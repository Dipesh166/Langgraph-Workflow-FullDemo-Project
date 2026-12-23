from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "langgraph-demo-api"
    app_env: str = "dev"
    log_level: str = "INFO"

    model_id: str = "Qwen/Qwen2.5-1.5B-Instruct"
    model_device: str = "cuda"
    max_attempts: int = 3
    pdf_dir: str = ""

    cors_origins: str = "*"

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
