"""Human-in-the-loop graph: writer -> extract -> interrupt at review."""
import logging
from typing import Annotated, TypedDict

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.types import interrupt

from app.workflows import llm

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3

# one module-level checkpointer: thread_id = run_id lets a freshly built
# graph resume the same conversation (MemorySaver holds it in process)
checkpointer = MemorySaver()


class HumanState(TypedDict):
    topic: str
    messages: Annotated[list, add_messages]
    draft: str
    attempt: int
    verdict: str
    review_feedback: str
    final_post: str


WRITER_SYSTEM_PROMPT = (
    "You are an expert LinkedIn content writer. Write engaging, "
    "professional LinkedIn posts about the given topic. "
    "Rules for good LinkedIn posts: strong hook in the first line, "
    "1 clear takeaway, easy to skim (short paragraphs), around "
    "150-200 words, ends with a question or call-to-action to invite "
    "engagement. Do not use hashtags."
)


def writer_node(state: HumanState) -> dict:
    attempt = state.get("attempt", 0)
    if attempt == 0:
        user_message = f"Write a LinkedIn post on this topic: {state['topic']}."
    else:
        user_message = (
            f"Your previous draft on {state['topic']} was rejected by a "
            f"human reviewer.\n\n"
            f"Reviewer feedback:\n{state.get('review_feedback', '')}\n\n"
            "Write a new, improved draft that addresses every point of "
            "the feedback. Do not repeat the same mistakes."
        )

    response = llm.get_writer_llm().invoke(
        [("system", WRITER_SYSTEM_PROMPT), ("human", user_message)]
    )
    content = llm.message_text(response).strip()
    logger.info("human draft attempt %d (%d chars)", attempt + 1, len(content))
    return {
        "messages": [("human", user_message), ("ai", content)],
        "attempt": attempt + 1,
    }


def extract_draft_node(state: HumanState) -> dict:
    draft = llm.message_text(state["messages"][-1]).strip()
    logger.info("extracted human draft (%d chars)", len(draft))
    return {"draft": draft}


def human_review_node(state: HumanState) -> dict:
    verdict = interrupt({"draft": state["draft"], "attempt": state["attempt"]})
    approved = bool(verdict.get("approved", False))
    feedback = str(verdict.get("feedback", "") or "")
    logger.info(
        "human verdict: %s | feedback: %s",
        "APPROVED" if approved else "REJECTED",
        feedback,
    )
    return {
        "verdict": "approved" if approved else "rejected",
        "review_feedback": feedback,
        "final_post": state["draft"] if approved else "",
    }


def route_after_review(state: HumanState):
    if state["verdict"] == "approved":
        return END
    if state.get("attempt", 0) >= MAX_ATTEMPTS:
        logger.info("human attempt cap reached (%d)", MAX_ATTEMPTS)
        return END
    return "Writer"


def build_human_graph():
    builder = StateGraph(HumanState)
    builder.add_node("Writer", writer_node)
    builder.add_node("extract_draft", extract_draft_node)
    builder.add_node("human_review", human_review_node)

    builder.add_edge(START, "Writer")
    builder.add_edge("Writer", "extract_draft")
    builder.add_edge("extract_draft", "human_review")
    builder.add_conditional_edges("human_review", route_after_review)
    return builder.compile(checkpointer=checkpointer)
