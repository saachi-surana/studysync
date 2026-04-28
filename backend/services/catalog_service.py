import re
import httpx
from bs4 import BeautifulSoup, NavigableString

CATALOG_BASE = "https://www.washington.edu/students/crscat"
EMPTY = {"title": "", "description": "", "credits": "", "prerequisites": ""}


async def lookup_course(course_code: str) -> dict:
    """Look up UW course info from the course catalog. Always returns a dict, never raises."""
    try:
        parts = course_code.strip().upper().split()
        if len(parts) < 2:
            return EMPTY.copy()
        dept, num = parts[0], parts[1]
        return await _fetch_course(dept, num)
    except Exception:
        return EMPTY.copy()


async def _fetch_course(dept: str, num: str) -> dict:
    result = EMPTY.copy()
    url = f"{CATALOG_BASE}/{dept.lower()}.html"

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(
                url, headers={"User-Agent": "Mozilla/5.0 StudySync/1.0"}
            )
    except Exception:
        return result

    if resp.status_code != 200:
        return result

    soup = BeautifulSoup(resp.text, "html.parser")

    # UW catalog anchors are like <a name="cse332"> or <a id="cse332">
    anchor_id = f"{dept.lower()}{num}"
    anchor = soup.find("a", {"name": anchor_id}) or soup.find("a", {"id": anchor_id})
    if not anchor:
        return result

    title_tag = anchor.find_next("b")
    if not title_tag:
        return result

    raw_title = title_tag.get_text(strip=True)

    # Extract credits: "(4)" or "(1-5)" or "(max. 15)"
    credits_match = re.search(r'\(([^)]+)\)', raw_title)
    credits = credits_match.group(1) if credits_match else ""

    # Strip "CSE 332 " prefix and " (4) QSR NW" suffix to get just the course name
    course_name = re.sub(
        rf'^{re.escape(dept)}\s+{re.escape(num)}\s+', '', raw_title, flags=re.IGNORECASE
    )
    course_name = re.sub(r'\s*\(.*$', '', course_name).strip()

    # Walk siblings to collect description text until next course entry
    description_parts = []
    prerequisites = ""

    for node in title_tag.next_siblings:
        node_name = getattr(node, 'name', None)

        # Stop at next course anchor, heading, or horizontal rule
        if node_name in ('h1', 'h2', 'h3', 'hr'):
            break
        if node_name == 'a' and (node.get('name') or node.get('id')):
            break
        if node_name == 'b':
            text = node.get_text(strip=True)
            if re.match(rf'^{re.escape(dept)}\s+\d', text, re.IGNORECASE):
                break

        if isinstance(node, NavigableString):
            text = str(node).strip()
        elif node_name == 'br':
            continue
        else:
            text = node.get_text(strip=True) if hasattr(node, 'get_text') else ""

        if not text:
            continue

        lower = text.lower()
        if lower.startswith('prerequisite'):
            prerequisites = text
        elif not lower.startswith(('view course offer', 'no credit if')):
            description_parts.append(text)

    result.update({
        "title": f"{dept.upper()} {num}: {course_name}",
        "description": " ".join(description_parts).strip(),
        "credits": credits,
        "prerequisites": prerequisites,
    })
    return result


def format_course_context(course: dict) -> str:
    """Format course DB row into an LLM context prefix string."""
    title = course.get("name", "")
    description = course.get("description", "") or ""
    credits = course.get("credits", "") or ""
    if not description:
        return ""
    credits_str = f"{credits} credit " if credits else ""
    return (
        f"This is a {credits_str}course called {title}. "
        f"Course description: {description} "
        f"Use this context to better understand what topics are important."
    )
