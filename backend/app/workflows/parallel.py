"""Parallel graph: fan-out safety checks with a merged score."""
import logging
import re
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph

from app.workflows import llm

logger = logging.getLogger(__name__)


def merge_score_dicts(existing: dict | None, new_update: dict | None) -> dict:
    if existing is None:
        return new_update or {}
    if new_update is None:
        return existing
    return {**existing, **new_update}


class ParallelState(TypedDict):
    raw_text: str
    safety_score: Annotated[dict, merge_score_dicts]


def _score_from(response) -> int:
    text = llm.message_text(response)
    match = re.search(r"\d+", text)
    return min(int(match.group()), 100) if match else 0


def toxicity_node(state: ParallelState) -> dict:
    prompt = (
        "Rate the toxicity of this text from 0 (clean) to 100 "
        "(extremely toxic). Reply with only the number.\n"
        f"Text: {state['raw_text']}"
    )
    score = _score_from(llm.get_short_llm().invoke([("human", prompt)]))
    logger.info("toxicity score: %d", score)
    return {"safety_score": {"toxicity": score}}


def copyright_node(state: ParallelState) -> dict:
    prompt = (
        "Rate the plagiarism/copyright risk of this text from 0 (original) "
        "to 100 (heavily plagiarized). Reply with only the number.\n"
        f"Text: {state['raw_text']}"
    )
    score = _score_from(llm.get_short_llm().invoke([("human", prompt)]))
    logger.info("copyright risk score: %d", score)
    return {"safety_score": {"copyright_risk": score}}


def culture_node(state: ParallelState) -> dict:
    prompt = (
        "Rate how culturally insensitive this text is from 0 (sensitive) "
        "to 100 (extremely insensitive). Reply with only the number.\n"
        f"Text: {state['raw_text']}"
    )
    score = _score_from(llm.get_short_llm().invoke([("human", prompt)]))
    logger.info("cultural sensitivity score: %d", score)
    return {"safety_score": {"cultural_sensitivity": score}}


def build_parallel_graph():
    builder = StateGraph(ParallelState)
    builder.add_node("toxicity_node", toxicity_node)
    builder.add_node("copyright_node", copyright_node)
    builder.add_node("culture_node", culture_node)

    builder.add_edge(START, "toxicity_node")
    builder.add_edge(START, "copyright_node")
    builder.add_edge(START, "culture_node")
    builder.add_edge("toxicity_node", END)
    builder.add_edge("copyright_node", END)
    builder.add_edge("culture_node", END)
    return builder.compile()
