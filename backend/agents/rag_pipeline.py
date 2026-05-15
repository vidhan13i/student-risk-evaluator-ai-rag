"""
RAG Pipeline — LangChain + HuggingFace embeddings + FAISS vector store
Uses free sentence-transformers model for embeddings.
"""
import logging
import os
from pathlib import Path
from typing import Optional

import pandas as pd
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain.schema import Document
from langchain.text_splitter import RecursiveCharacterTextSplitter

from core.config import settings

logger = logging.getLogger(__name__)


class RAGPipeline:
    def __init__(self, data_dir: Optional[str] = None):
        self.data_dir = Path(data_dir or settings.DATA_DIR)
        self.embeddings: Optional[HuggingFaceEmbeddings] = None
        self.vector_store: Optional[FAISS] = None
        self._built = False

    def build(self) -> None:
        """Build vector store from historical intervention cases."""
        if self._built:
            return
        logger.info("[RAG] Loading embedding model (HuggingFace free)...")
        self.embeddings = HuggingFaceEmbeddings(
            model_name=settings.EMBEDDING_MODEL,
            model_kwargs={"device": "cpu"},
            encode_kwargs={"normalize_embeddings": True},
        )
        docs = self._load_cases()
        logger.info(f"[RAG] Indexing {len(docs)} intervention case documents...")
        self.vector_store = FAISS.from_documents(docs, self.embeddings)
        self._built = True
        logger.info("[RAG] Vector store ready ✅")

    def rebuild(self) -> None:
        """Force rebuild — useful after uploading new intervention data."""
        self._built = False
        self.vector_store = None
        self.embeddings = None
        self.build()

    def _load_cases(self) -> list[Document]:
        path = self.data_dir / "historical_interventions.csv"
        docs: list[Document] = []

        if path.exists():
            df = pd.read_csv(path)
            for _, row in df.iterrows():
                text = (
                    f"Case ID: {row['case_id']}\n"
                    f"Risk Level: {row['risk_level']}\n"
                    f"Issue: {row['issue']}\n"
                    f"Intervention: {row['intervention']}\n"
                    f"Outcome: {row['outcome']}\n"
                    f"Strategy: {row['strategy']}"
                )
                docs.append(Document(
                    page_content=text,
                    metadata={
                        "case_id": str(row["case_id"]),
                        "risk_level": str(row["risk_level"]),
                        "strategy": str(row["strategy"]),
                    },
                ))

        # Synthetic long-form reports
        splitter = RecursiveCharacterTextSplitter(chunk_size=400, chunk_overlap=50)
        for text in self._synthetic_reports():
            docs.extend(splitter.create_documents([text]))

        return docs

    def _synthetic_reports(self) -> list[str]:
        return [
            """Intervention Report - High Risk Academic Recovery Program 2023
            Students who exhibit a downward score trajectory of more than 15 points across four
            assessments combined with attendance below 60% are placed in the High Risk Fast Track.
            This program pairs students with a dedicated faculty mentor who meets weekly.
            Counsellors conduct bi-weekly check-ins focusing on workload stress and personal challenges.
            Peer tutoring is arranged for the two lowest-scoring subjects. Parents are notified via
            formal letter. Outcome: 68% of enrolled students passed the semester. The key success
            factor was early identification — students flagged by week 4 showed 2x better outcomes
            than those flagged by week 8.""",
            """Medium Risk Intervention Playbook - Student Services 2022
            Students categorized as medium risk typically show one of two patterns: consistent
            underperformance without decline, or a sudden single-assessment dip. For the first pattern,
            study skill workshops are recommended. For the second pattern, a single check-in email
            from the course faculty member is usually sufficient. Study groups have shown a 40% improvement
            in assignment completion rates for medium-risk students. Gamified progress dashboards
            accessible to students themselves have also shown positive engagement effects.""",
            """Low Risk Early Support Initiative 2023
            Even low-risk students benefit from proactive outreach. Automated resource emails sent
            after assessment 2 showed a 15% improvement in assessment 3 scores for borderline-low students.
            Peer mentoring sign-up links and study schedule templates are sent automatically. Students
            who self-identify as struggling are fast-tracked to medium risk protocols.""",
            """Faculty Mentoring Best Practices - Academic Support Office
            Weekly 15-minute check-ins are more effective than monthly hour-long meetings.
            Faculty should focus on three specific concerns per session rather than general check-ins.
            Digital attendance tracking allows earlier identification of emerging patterns.
            Cross-referencing assignment scores with attendance reveals that attendance drops
            typically precede score drops by 2-3 weeks, enabling predictive early warning.""",
        ]

    def retrieve(self, query: str, risk_level: str, k: int = 3) -> str:
        """Retrieve top-k relevant intervention cases as context string."""
        if not self._built:
            self.build()
        enhanced_query = f"{risk_level} risk student: {query}"
        results = self.vector_store.similarity_search(enhanced_query, k=k)
        return "\n\n---\n\n".join([doc.page_content for doc in results])

    @property
    def is_ready(self) -> bool:
        return self._built


# Singleton
_rag: Optional[RAGPipeline] = None


def get_rag() -> RAGPipeline:
    global _rag
    if _rag is None:
        _rag = RAGPipeline()
        _rag.build()
    return _rag
