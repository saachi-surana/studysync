import re
from pypdf import PdfReader
from io import BytesIO


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract and clean text from a PDF file given as bytes."""
    reader = PdfReader(BytesIO(file_bytes))
    pages = []
    for page in reader.pages:
        text = page.extract_text() or ""
        pages.append(text)

    full_text = "\n\n".join(pages)
    return _clean_text(full_text)


def _clean_text(text: str) -> str:
    # Collapse excessive whitespace
    text = re.sub(r"\r\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)

    # Remove common header/footer patterns (page numbers, repeated short lines)
    lines = text.split("\n")
    cleaned = []
    for line in lines:
        stripped = line.strip()
        # Skip lone page numbers
        if re.fullmatch(r"\d+", stripped):
            continue
        # Skip very short repeated lines that look like headers/footers
        if len(stripped) < 3:
            continue
        cleaned.append(stripped)

    return "\n".join(cleaned).strip()
