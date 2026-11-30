from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_SECRET = "change-me-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str = "sqlite:///./archintx.db"
    secret_key: str = DEFAULT_SECRET
    access_token_expire_minutes: int = 60
    cors_origins: str = "http://localhost:5173"
    seed_admin_email: str = "admin@archintx.com"
    seed_admin_password: str = "Admin@123"
    seed_student_email: str = "student@archintx.com"
    seed_student_password: str = "Student@123"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()

if settings.environment == "production" and settings.secret_key == DEFAULT_SECRET:
    raise RuntimeError("SECRET_KEY must be set to a strong random value in production")
