from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str
    DATABASE_SYNC_URL: str

    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    SSO_SHARED_SECRET: str = ""

    # AI provider
    AI_PROVIDER: str = "xai"
    XAI_API_KEY: str = ""
    XAI_MODEL: str = "grok-4.3"
    XAI_BASE_URL: str = "https://api.x.ai/v1"
    GROQ_API_KEY: str = ""
    GROQ_API_KEY_2: str = ""  # optional second account; used when the first hits its daily cap
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o"
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-20250514"

    # Facebook Marketing API
    FB_APP_ID: str = ""
    FB_APP_SECRET: str = ""
    FB_ACCESS_TOKEN: str = ""
    FB_AD_ACCOUNT_ID: str = ""
    FB_API_VERSION: str = "v21.0"

    # Email (Automated Reports & Alerts). Any SMTP service works: Gmail /
    # Google Workspace (app password), Outlook, SendGrid, Mailgun, Amazon SES...
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""            # e.g. "Decoinks Reports <reports@yourdomain.com>"
    SMTP_SECURITY: str = "starttls"  # "starttls" (port 587), "ssl" (port 465) or "none"

    # Automated reports scheduler
    AUTOMATED_REPORTS_ENABLED: bool = True
    # Minutes past the hour to build hourly reports: Meta needs time to publish
    # the hour that just ended.
    REPORT_SEND_MINUTE: int = 20

    # Qdrant
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str = ""
    QDRANT_COLLECTION: str = "ad_embeddings"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Frontend
    FRONTEND_URL: str = "http://localhost:5173"

    # Behavior
    CONFIDENCE_THRESHOLD: int = 65
    AUTO_ANALYZE: bool = True
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 10
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
