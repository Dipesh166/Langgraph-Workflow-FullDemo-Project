"""Sequential graph: edit -> script."""
import logging
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app.workflows import llm

logger = logging.getLogger(__name__)


class SequentialState(TypedDict):
    raw_input: str
    edited_text: str
    script_txt: str


def editor_node(state: SequentialState) -> dict:
    prompt = (
        "Clean up the following raw text. Fix grammar mistakes and spelling "
        "errors. Return only the corrected text.\n\n"
        f"Raw text: {state['raw_input']}"
    )
    response = llm.get_general_llm().invoke([("human", prompt)])
    edited = llm.message_text(response).strip()
    logger.info("editor produced %d chars", len(edited))
    return {"edited_text": edited}


def scriptwriter_node(state: SequentialState) -> dict:
    prompt = (
        "Create a compelling script based on the following edited text. "
        "Return only the script.\n\n"
        f"Edited text: {state['edited_text']}"
    )
    response = llm.get_general_llm().invoke([("human", prompt)])
    script = llm.message_text(response).strip()
    logger.info("scriptwriter produced %d chars", len(script))
    return {"script_txt": script}


def build_sequential_graph():
    builder = StateGraph(SequentialState)
    builder.add_node("editor", editor_node)
    builder.add_node("scriptwriter", scriptwriter_node)
    builder.add_edge(START, "editor")
    builder.add_edge("editor", "scriptwriter")
    builder.add_edge("scriptwriter", END)
    return builder.compile()
