"""
Backfill script — downloads ad creative images from Meta CDN and stores them in MinIO.

For ALL ads that lack a working MinIO screenshot_url, attempts to download from:
  1. media_url (primary Meta creative)
  2. video_poster_url (poster frame for video ads)
  3. ad_creative_url (if stored separately)

If all sources return 4xx/expired, marks ad as image_permanently_lost=True.
Safe to re-run: skips ads already with a MinIO URL.

Run:
  python -m app.scripts.backfill_minio [--limit 100] [--dry-run] [--batch-size 25]
"""

import asyncio
import argparse
import logging
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from sqlalchemy import select, or_, and_
from app.database import AsyncSessionLocal
from app.models.ad import Ad
from app.models.competitor import Competitor
from app.core.storage.s3_writer import download_and_store_image

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# MinIO URL prefix — if screenshot_url starts with this, it's already stored
MINIO_PREFIXES = ("http://localhost:9000/", "http://31.97.110.197:9000/", "/api/media/")


def is_minio_url(url: str) -> bool:
    """Check if a URL is already pointing to our MinIO storage."""
    if not url:
        return False
    return any(url.startswith(prefix) for prefix in MINIO_PREFIXES)


async def backfill(limit: int = 0, dry_run: bool = False, batch_size: int = 25, delay: float = 0.5):
    """
    Iterate all ads needing an image backfill:
    - screenshot_url is NULL or empty
    - screenshot_url points to Meta CDN (scontent/fbcdn) instead of MinIO
    - image_permanently_lost is False (skip already-failed)

    For each, try to download and store in MinIO.
    """
    async with AsyncSessionLocal() as db:
        # Find ads needing backfill
        stmt = (
            select(Ad, Competitor.name)
            .join(Competitor, Ad.competitor_id == Competitor.id)
            .where(
                Ad.image_permanently_lost == False,
                or_(
                    Ad.screenshot_url.is_(None),
                    Ad.screenshot_url == "",
                    and_(
                        Ad.screenshot_url.isnot(None),
                        Ad.screenshot_url != "",
                        ~Ad.screenshot_url.startswith("http://localhost:9000/"),
                        ~Ad.screenshot_url.startswith("http://31.97.110.197:9000/"),
                        ~Ad.screenshot_url.startswith("/api/media/"),
                    ),
                ),
            )
            .order_by(Ad.days_running.desc())  # Prioritize long-running (proven) ads
        )

        if limit > 0:
            stmt = stmt.limit(limit)

        rows = (await db.execute(stmt)).all()
        total = len(rows)
        logger.info(f"[backfill] Found {total} ads to backfill")

        if total == 0:
            logger.info("[backfill] Nothing to do — all ads have MinIO images or are marked permanently lost")
            return

        if dry_run:
            logger.info("[backfill] DRY RUN — no changes will be made")
            for ad, comp_name in rows[:20]:
                has_media = bool(ad.media_url)
                has_poster = bool(ad.video_poster_url)
                logger.info(
                    f"  Would process: {comp_name} / {ad.ad_library_id or str(ad.id)[:8]} "
                    f"({ad.days_running}d, media={has_media}, poster={has_poster})"
                )
            return

        success = 0
        failed_permanent = 0
        failed_transient = 0
        skipped = 0

        for i, (ad, comp_name) in enumerate(rows):
            # Build list of source URLs to try (in priority order)
            sources = []
            if ad.media_url and ("scontent" in ad.media_url or "fbcdn" in ad.media_url):
                sources.append(ad.media_url)
            if ad.video_poster_url and ("scontent" in ad.video_poster_url or "fbcdn" in ad.video_poster_url):
                sources.append(ad.video_poster_url)
            # Also try screenshot_url if it's a Meta URL (not MinIO)
            if ad.screenshot_url and ("scontent" in ad.screenshot_url or "fbcdn" in ad.screenshot_url):
                sources.append(ad.screenshot_url)

            if not sources:
                # No Meta URL to try — mark as permanently lost
                ad.image_permanently_lost = True
                ad.screenshot_url = ""
                failed_permanent += 1
                if (i + 1) % batch_size == 0:
                    await db.commit()
                continue

            # Build storage key
            brand_slug = (comp_name or "unknown").lower().replace(" ", "_")[:30]
            ad_id = ad.ad_library_id or str(ad.id)[:16]
            ext = "jpg"
            for src in sources:
                if ".png" in src:
                    ext = "png"
                    break
                elif ".webp" in src:
                    ext = "webp"
                    break
            key = f"ad-creatives/{brand_slug}/{ad_id}.{ext}"

            # Try each source URL
            stored_url = None
            for src_url in sources:
                stored_url = await download_and_store_image(src_url, key)
                if stored_url:
                    break
                # Small delay between retries
                await asyncio.sleep(0.2)

            if stored_url:
                ad.screenshot_url = stored_url
                success += 1
            else:
                # All sources failed — mark as permanently lost
                ad.image_permanently_lost = True
                ad.screenshot_url = ""
                failed_permanent += 1

            # Batch commit + progress log
            if (i + 1) % batch_size == 0:
                await db.commit()
                logger.info(
                    f"[backfill] Progress: {i + 1}/{total} | "
                    f"success={success}, permanent_fail={failed_permanent}, transient_fail={failed_transient}"
                )

            # Rate limit
            await asyncio.sleep(delay)

        # Final commit
        await db.commit()

        logger.info(
            f"\n[backfill] === COMPLETE ===\n"
            f"  Total to process: {total}\n"
            f"  Successfully stored: {success}\n"
            f"  Permanently lost (all URLs expired): {failed_permanent}\n"
            f"  Skipped (no source URL): {skipped}\n"
        )

        # Final stats
        total_ads = (await db.execute(select(Ad))).scalars().all()
        with_minio = sum(1 for a in total_ads if a.screenshot_url and is_minio_url(a.screenshot_url))
        permanently_lost = sum(1 for a in total_ads if a.image_permanently_lost)
        logger.info(
            f"  DB totals: {len(total_ads)} ads | "
            f"{with_minio} with MinIO | "
            f"{permanently_lost} permanently lost | "
            f"{len(total_ads) - with_minio - permanently_lost} still need backfill"
        )


def main():
    parser = argparse.ArgumentParser(description="Backfill ad images to MinIO")
    parser.add_argument("--limit", type=int, default=0, help="Max ads to process (0 = all)")
    parser.add_argument("--dry-run", action="store_true", help="Just show what would be done")
    parser.add_argument("--batch-size", type=int, default=25, help="Commit every N ads")
    parser.add_argument("--delay", type=float, default=0.5, help="Seconds between downloads")
    args = parser.parse_args()

    asyncio.run(backfill(
        limit=args.limit,
        dry_run=args.dry_run,
        batch_size=args.batch_size,
        delay=args.delay,
    ))


if __name__ == "__main__":
    main()
