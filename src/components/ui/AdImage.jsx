import { useState } from 'react'
import { Image, Play } from 'lucide-react'
import { cn } from '../../lib/utils'

/**
 * Universal ad image component with fallback chain:
 * 1. screenshot_url (MinIO — stable)
 * 2. media_url (Meta CDN — may expire)
 * 3. video_poster_url (for video ads)
 * 4. Placeholder tile with headline text
 *
 * If image_permanently_lost is true, goes straight to placeholder.
 */
export default function AdImage({
  ad,
  className = '',
  aspectRatio = '4/3',
  showPlayOverlay = true,
  size = 'md', // xs, sm, md, lg
}) {
  const isLost = ad.image_permanently_lost

  // Build fallback chain
  const sources = []
  if (!isLost) {
    if (ad.screenshot_url) sources.push(ad.screenshot_url)
    if (ad.media_url) sources.push(ad.media_url)
    if (ad.video_poster_url) sources.push(ad.video_poster_url)
  }

  const [srcIndex, setSrcIndex] = useState(0)
  const currentSrc = sources[srcIndex] || null

  const handleError = () => {
    if (srcIndex < sources.length - 1) {
      setSrcIndex(srcIndex + 1)
    } else {
      setSrcIndex(-1) // All failed
    }
  }

  const showImage = currentSrc && srcIndex >= 0

  // Placeholder tile
  const sizeClasses = {
    xs: 'h-10 w-10',
    sm: 'h-16 w-12',
    md: 'h-20 w-16',
    lg: 'h-32 w-full',
  }

  if (!showImage) {
    return (
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-md border border-border-default bg-gradient-to-br from-gray-50 to-gray-100',
          sizeClasses[size] || '',
          className,
        )}
        style={size === 'lg' ? { aspectRatio } : undefined}
      >
        <div className="flex flex-col items-center gap-0.5 p-1 text-center">
          <Image size={size === 'xs' ? 10 : size === 'sm' ? 12 : 16} className="text-gray-300" />
          {size !== 'xs' && ad.headline && (
            <span className="line-clamp-2 text-[8px] font-medium leading-tight text-gray-400">
              {ad.headline}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md border border-border-default bg-gray-50',
        sizeClasses[size] || '',
        className,
      )}
      style={size === 'lg' ? { aspectRatio } : undefined}
    >
      <img
        src={currentSrc}
        alt={ad.headline || 'Ad creative'}
        className="h-full w-full object-cover"
        loading="lazy"
        onError={handleError}
      />
      {/* Play overlay for video ads */}
      {ad.is_video && showPlayOverlay && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm">
            <Play size={12} className="text-white" fill="white" />
          </div>
        </div>
      )}
      {/* Inactive badge */}
      {(ad.removed_at || ad.status === 'removed') && (
        <span className="absolute right-1 top-1 rounded-full bg-gray-600/80 px-1.5 py-0.5 text-[8px] font-semibold text-white backdrop-blur-sm">
          Inactive
        </span>
      )}
      {ad.status === 'paused' && (
        <span className="absolute right-1 top-1 rounded-full bg-amber-500/80 px-1.5 py-0.5 text-[8px] font-semibold text-white backdrop-blur-sm">
          Paused
        </span>
      )}
    </div>
  )
}
