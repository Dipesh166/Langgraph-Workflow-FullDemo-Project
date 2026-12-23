"""Conditional graph: classify -> route -> RAG or direct answer."""
import logging
from pathlib import Path
from typing import Annotated, TypedDict

from langchain_community.document_loaders import PyPDFLoader
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages

from app.core.config import Settings, get_settings
from app.workflows import llm

logger = logging.getLogger(__name__)

DEFAULT_DOCS_DIR = Path(__file__).resolve().parents[3]

_academic_retriever = None
_fee_retriever = None


def initialize(settings: Settings | None = None) -> None:
    """Builds both PDF retrievers once at startup; fails fast if missing (R6)."""
    global _academic_retriever, _fee_retriever
    settings = settings or get_settings()
    docs_dir = Path(settings.pdf_dir) if settings.pdf_dir else DEFAULT_DOCS_DIR
    embeddings = HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2",
        model_kwargs={"device": settings.model_device},
    )
    _academic_retriever = _build_retriever(
        docs_dir / "academics_handbook.pdf", embeddings
    )
    _fee_retriever = _build_retriever(
        docs_dir / "fee_structure.pdf", embeddings
    )


def _build_retriever(pdf_path: Path, embeddings):
    if not pdf_path.exists():
        raise FileNotFoundError(f"RAG source document missing: {pdf_path}")
    documents = PyPDFLoader(str(pdf_path)).load()
    chunks = RecursiveCharacterTextSplitter(
        chunk_size=800, chunk_overlap=100
    ).split_documents(documents)
    vectorstore = FAISS.from_documents(chunks, embeddings)
    logger.info("retriever built from %s (%d chunks)", pdf_path.name, len(chunks))
    return vectorstore.as_retriever(search_kwargs={"k": 4})


class ConditionalState(TypedDict):
    programme: str
    messages: Annotated[list, add_messages]
    query_type: str
    retrieved_context: str
    answer: str
    branch: str


def classifier_node(state: ConditionalState) -> dict:
    last_message = state["messages"][-1].content
    prompt = (
        "Classify the following student query into exactly one category: "
        "'academic', 'fee', or 'general'.\n\n"
        "Use 'academic' for questions about attendance, exams, grading, "
        "credits, promotion, course structure, summer training, or degree "
        "requirements.\n"
        "Use 'fee' for questions about tuition, payment, refund, late "
        "charges, scholarships, or any money-related topic.\n"
        "Use 'general' for greetings, casual talk, or anything not related "
        "to the college rules or fee.\n\n"
        f"Query: {last_message}\n\n"
        "Return only one word: academic, fee, or general."
    )
    response = llm.get_short_llm().invoke([("human", prompt)])
    category = llm.message_text(response).lower()

    if "academic" in category:
        category = "academic"
    elif "fee" in category:
        category = "fee"
    else:
        category = "general"

    logger.info("query classified as %s", category)
    return {"query_type": category}


def _retrieve(kind: str, state: ConditionalState) -> dict:
    retriever = _academic_retriever if kind == "academic" else _fee_retriever
    if retriever is None:
        raise RuntimeError("conditional_rag.initialize() has not been called")
    docs = retriever.invoke(state["messages"][-1].content)
    context = "\n\n".join(doc.page_content for doc in docs)
    logger.info("retrieved %d chunks for %s", len(docs), kind)
    return {"retrieved_context": context}


def academic_rag_node(state: ConditionalState) -> dict:
    return {**_retrieve("academic", state), "branch": "academic_rag"}


def fee_rag_node(state: ConditionalState) -> dict:
    return {**_retrieve("fee", state), "branch": "fee_rag"}


def general_node(state: ConditionalState) -> dict:
    return {"retrieved_context": "", "branch": "general"}


def response_node(state: ConditionalState) -> dict:
    query = state["messages"][-1].content
    programme = state.get("programme", "Unknown")
    context = state["retrieved_context"]

    if not context:
        prompt = (
            f"You are a friendly college assistant talking to a {programme} "
            f"student. Answer this question using your own general "
            f"knowledge:\n\n{query}"
        )
    else:
        prompt = (
            f"You are a college assistant helping a {programme} student. "
            f"Use the following context from the official college documents "
            f"to answer the question accurately. If the context mentions "
            f"specific figures for different programmes, highlight the one "
            f"relevant to {programme} if possible.\n\n"
            f"Context:\n{context}\n\n"
            f"Question:\n{query}\n\n"
            "Give a clear, friendly, and precise answer."
        )
    response = llm.get_general_llm().invoke([("human", prompt)])
    answer = llm.message_text(response).strip()
    logger.info("answer produced (%d chars)", len(answer))
    return {"messages": [("ai", answer)], "answer": answer}


def route_query(state: ConditionalState):
    if state["query_type"] == "academic":
        return "academic_rag"
    if state["query_type"] == "fee":
        return "fee_rag"
    return "general"


def build_conditional_graph():
    builder = StateGraph(ConditionalState)
    builder.add_node("classifier", classifier_node)
    builder.add_node("academic_rag", academic_rag_node)
    builder.add_node("fee_rag", fee_rag_node)
    builder.add_node("general", general_node)
    builder.add_node("response", response_node)

    builder.add_edge(START, "classifier")
    builder.add_conditional_edges("classifier", route_query)
    builder.add_edge("academic_rag", "response")
    builder.add_edge("fee_rag", "response")
    builder.add_edge("general", "response")
    builder.add_edge("response", END)
    return builder.compile()
