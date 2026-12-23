"""Iterative graph: writer <-> reviewer loop with tool support."""
import logging
from typing import Annotated, TypedDict

from langchain_community.tools import DuckDuckGoSearchRun
from langchain_community.utilities import DuckDuckGoSearchAPIWrapper
from langchain_core.messages import AIMessage, ToolMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode

from app.core.config import get_settings
from app.workflows import llm

logger = logging.getLogger(__name__)

MAX_SEARCH_ROUNDS = 2

search_tool = DuckDuckGoSearchRun(
    api_wrapper=DuckDuckGoSearchAPIWrapper(max_results=3)
)
SEARCH_TOOL_NAME = search_tool.name
tool_node = ToolNode([search_tool])


class IterativeState(TypedDict):
    topic: str
    messages: Annotated[list, add_messages]
    draft: str
    review_feedback: str
    is_approved: bool
    attempt: int
    final_post: str


WRITER_SYSTEM_PROMPT = (
    "You are an expert LinkedIn content writer. Your job is to write "
    "engaging, professional LinkedIn posts about the given topic. "
    "If the topic requires up-to-date information, statistics, or "
    "current trends, ask for a web search first by replying with exactly "
    "one line in the form 'SEARCH: <search query>' and nothing else. "
    "Otherwise write the post directly. "
    "If you have already received feedback on a previous draft, carefully "
    "address every point in the new draft. "
    "Rules for good LinkedIn posts: strong hook in the first line, "
    "1 clear takeaway, easy to skim (short paragraphs), around "
    "150-200 words, ends with a question or call-to-action to invite "
    "engagement. Do not use hashtags."
)

REVIEWER_SYSTEM_PROMPT = (
    "You are a strict LinkedIn content reviewer. You judge whether a "
    "post is publish-ready. Evaluate against these criteria:\n"
    "1. Strong hook in the first line\n"
    "2. One clear, valuable takeaway\n"
    "3. Easy to skim - uses short paragraphs\n"
    "4. Roughly 150-200 words\n"
    "5. Ends with an engaging question or CTA\n"
    "6. Professional but human tone (not corporate-robotic)\n"
    "7. No hashtags\n\n"
    "Respond in exactly this format:\n"
    "VERDICT: APPROVED or REJECTED\n"
    "FEEDBACK: <one short paragraph explaining why>\n\n"
    "Be strict but fair. Approve only if the post genuinely meets all "
    "criteria. Reject if even one criterion is clearly missing."
)


def writer_node(state: IterativeState) -> dict:
    attempt = state.get("attempt", 0)
    topic = state["topic"]
    previous_feedback = state.get("review_feedback", "")

    tool_results = [
        m.content
        for m in state.get("messages", [])
        if isinstance(m, ToolMessage) and isinstance(m.content, str)
    ]
    search_count = len(tool_results)

    if attempt == 0:
        user_message = f"Write a LinkedIn post on this topic: {topic}."
    else:
        user_message = (
            f"Your previous draft on {topic} was rejected.\n\n"
            f"Here is the reviewer's feedback:\n\n{previous_feedback}\n\n"
            "Write a new, improved draft that fixes every issue mentioned. "
            "Do not repeat the same mistakes."
        )

    if tool_results:
        user_message += (
            "\n\nWeb search results (use them as fresh context):\n"
            + "\n---\n".join(tool_results)
        )

    response = llm.get_writer_llm().invoke(
        [("system", WRITER_SYSTEM_PROMPT), ("human", user_message)]
    )
    content = llm.message_text(response).strip()

    # marker-based tool call: the local pipeline cannot do native tool calling
    first_line = content.splitlines()[0].strip() if content else ""
    first_line = first_line.strip('"').strip("'").strip()
    if first_line.upper().startswith("SEARCH:") and search_count < MAX_SEARCH_ROUNDS:
        query = first_line.split(":", 1)[1].strip() or topic
        logger.info("writer requested search: %s", query)
        tool_call = {
            "name": SEARCH_TOOL_NAME,
            "args": {"query": query},
            "id": f"search_{attempt}_{search_count}",
            "type": "tool_call",
        }
        return {
            "messages": [AIMessage(content="", tool_calls=[tool_call])],
            "attempt": attempt,
        }

    logger.info("draft attempt %d (%d chars)", attempt + 1, len(content))
    return {
        "messages": [("human", user_message), AIMessage(content=content)],
        "attempt": attempt + 1,
    }


def extract_draft_node(state: IterativeState) -> dict:
    last_message = state["messages"][-1]
    draft = llm.message_text(last_message).strip()
    logger.info("extracted draft (%d chars)", len(draft))
    return {"draft": draft}


def reviewer_node(state: IterativeState) -> dict:
    prompt = (
        f"Review this LinkedIn post draft:\n\n{state['draft']}\n\n"
        "Give your review."
    )
    response = llm.get_reviewer_llm().invoke(
        [("system", REVIEWER_SYSTEM_PROMPT), ("human", prompt)]
    )
    review_text = llm.message_text(response).strip()

    verdict_section = review_text.upper().split("FEEDBACK")[0]
    is_approved = (
        "APPROVED" in verdict_section and "REJECTED" not in verdict_section
    )
    if "FEEDBACK" in review_text:
        feedback = review_text.split("FEEDBACK", 1)[1].lstrip(":").strip()
    else:
        feedback = review_text

    verdict = "APPROVED" if is_approved else "REJECTED"
    logger.info("verdict: %s | feedback: %s", verdict, feedback)
    return {
        "review_feedback": feedback,
        "is_approved": is_approved,
        "final_post": state["draft"] if is_approved else "",
    }


def should_use_tool(state: IterativeState):
    last_message = state["messages"][-1]
    if getattr(last_message, "tool_calls", None):
        return "tools"
    return "extract_draft"


def should_stop_looping(state: IterativeState):
    if state.get("is_approved"):
        return END
    if state.get("attempt", 0) >= get_settings().max_attempts:
        logger.info("max attempts reached (%d)", get_settings().max_attempts)
        return END
    return "Writer"


def build_iterative_graph():
    builder = StateGraph(IterativeState)
    builder.add_node("Writer", writer_node)
    builder.add_node("tools", tool_node)
    builder.add_node("extract_draft", extract_draft_node)
    builder.add_node("reviewer", reviewer_node)

    builder.add_edge(START, "Writer")
    builder.add_conditional_edges("Writer", should_use_tool)
    builder.add_edge("tools", "Writer")
    builder.add_edge("extract_draft", "reviewer")
    builder.add_conditional_edges("reviewer", should_stop_looping)
    return builder.compile()
