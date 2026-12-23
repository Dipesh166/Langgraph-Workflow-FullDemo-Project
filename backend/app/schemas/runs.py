"""Run request and response DTOs."""
from pydantic import BaseModel, Field, field_validator

from app.schemas.common import RunStatus


class SequentialRunCreate(BaseModel):
    raw_text: str = Field(min_length=1, max_length=20_000)


class ParallelRunCreate(BaseModel):
    raw_text: str = Field(min_length=1, max_length=20_000)


class ConditionalRunCreate(BaseModel):
    query: str = Field(min_length=1, max_length=2_000)
    programme: str = Field(min_length=1, max_length=100)


class IterativeRunCreate(BaseModel):
    topic: str = Field(min_length=1, max_length=500)


class HumanRunCreate(BaseModel):
    topic: str = Field(min_length=1, max_length=500)


class ReviewSubmit(BaseModel):
    approved: bool
    feedback: str = ""

    @field_validator("feedback")
    @classmethod
    def feedback_within_50_words(cls, value: str) -> str:
        if len(value.split()) > 50:
            raise ValueError("feedback must be at most 50 words")
        return value


class InterruptPayload(BaseModel):
    draft: str
    attempt: int


class RunQueued(BaseModel):
    """202 response: run accepted and placed on the worker queue."""

    run_id: str
    workflow: str
    status: RunStatus


class HumanRunAccepted(BaseModel):
    """202 response: graph ran up to (or resumed to) the next interrupt."""

    run_id: str
    workflow: str
    status: RunStatus
    interrupt: InterruptPayload | None = None


class RunView(BaseModel):
    run_id: str
    workflow: str
    status: RunStatus
    state: dict = Field(default_factory=dict)
    error: str | None = None
