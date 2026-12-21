"""Domain Adapter Service: explicit @tag parsing and the MedGemma multi-adapter connector.

Exactly four choices exist:
  - general        MedGemma base model (default when nothing is selected)
  - radiology      @radiology
  - dermatology    @dermatology
  - ophthalmology  @ophthalmology
"""

import logging
import re
from typing import Optional, Tuple
import httpx

from app.config import settings

logger = logging.getLogger(__name__)

DEFAULT_ADAPTER = "general"

CANONICAL_ADAPTERS: dict[str, dict] = {
    "general": {
        "display_name": "General Medicine",
        "description": "MedGemma base model for general clinical queries and primary care",
        "aliases": ["general", "base"],
    },
    "radiology": {
        "display_name": "Radiology",
        "description": "Medical imaging, X-rays, CT scans, MRI, ultrasound, and radiological findings",
        "aliases": ["radiology", "rad"],
    },
    "dermatology": {
        "display_name": "Dermatology",
        "description": "Skin, hair, and nail conditions, rashes, lesions, moles, eczema, psoriasis, dermoscopy",
        "aliases": ["dermatology", "derm", "derma"],
    },
    "ophthalmology": {
        "display_name": "Ophthalmology",
        "description": "Eye and vision conditions, retinal health, fundus imaging, OCT scans, ocular disease",
        "aliases": ["ophthalmology", "opthalmology", "opthamology", "opht"],
    },
}

# Only these can be chosen with an @tag ("general" is the default, never tagged)
TAGGABLE_ADAPTERS = ("radiology", "dermatology", "ophthalmology")

# Explicit @adapter tag (e.g. @radiology). Tolerates trailing punctuation.
TAG_REGEX = re.compile(r"(?:^|\s)@([a-zA-Z0-9_]+)(?=[\s,:;.!?]|$)[,:;.!?]?", re.IGNORECASE)


def _lookup(name: str, allowed: Optional[tuple] = None) -> Optional[str]:
    name = name.lower().strip().replace(" ", "_").replace("-", "_")
    for key, meta in CANONICAL_ADAPTERS.items():
        if allowed is not None and key not in allowed:
            continue
        if name == key or name in meta["aliases"] or name == meta["display_name"].lower().replace(" ", "_"):
            return key
    return None


def parse_explicit_adapter_tag(message: str) -> Tuple[Optional[str], str]:
    """Extracts an @adapter tag and returns (adapter_key, clean_message).
    Unknown tags (anything other than the three adapters) are left in the text.
    """
    for match in TAG_REGEX.finditer(message):
        key = _lookup(match.group(1), TAGGABLE_ADAPTERS)
        if key:
            clean = message[: match.start()] + " " + message[match.end():]
            return key, re.sub(r"\s+", " ", clean).strip()
    return None, message


async def resolve_adapter(message: str, explicit_specialty: Optional[str] = None) -> Tuple[str, str, bool]:
    """Resolves the adapter:
    1. @tag in the message
    2. adapter chosen in the UI dropdown
    3. otherwise the MedGemma base model (general)

    Returns: (adapter_key, clean_message, is_explicit)
    """
    tag, clean_msg = parse_explicit_adapter_tag(message)
    if tag:
        return tag, clean_msg, True

    if explicit_specialty:
        key = _lookup(explicit_specialty)
        if key and key != DEFAULT_ADAPTER:
            return key, message, True

    return DEFAULT_ADAPTER, message, False


async def call_remote_medgemma_adapter(
    adapter: str,
    question: str,
    timeout_seconds: float = 120.0,
) -> Optional[str]:
    """Sends payload to remote MedGemma multi-adapter ngrok service.
    Payload: {"adapter": adapter, "question": question}
    Returns response text or None on failure/unconfigured.
    """
    if not settings.medgemma_adapter_url:
        return None

    url = f"{settings.medgemma_adapter_url.rstrip('/')}/chat"
    payload = {
        "adapter": adapter,
        "question": question,
    }
    headers = {
        "ngrok-skip-browser-warning": "true",
        "User-Agent": "MedSysAI/1.0",
        "Content-Type": "application/json",
    }

    try:
        # 5s connect timeout to detect if tunnel is down, long read timeout for GPU generation
        timeout = httpx.Timeout(timeout_seconds, connect=5.0)
        async with httpx.AsyncClient(timeout=timeout, headers=headers) as client:
            res = await client.post(url, json=payload)
            if res.status_code == 200:
                data = res.json()
                if isinstance(data, dict):
                    return data.get("response") or data.get("answer") or data.get("content") or data.get("generated_text") or str(data)
                elif isinstance(data, str):
                    return data
            else:
                logger.info(f"Remote MedGemma adapter returned status {res.status_code}, falling back.")
    except Exception as e:
        logger.info(f"Remote MedGemma adapter request failed or timed out: {e}")

    return None


def get_adapter_display_name(adapter_key: str) -> str:
    """Returns friendly display name for UI badge."""
    meta = CANONICAL_ADAPTERS.get(adapter_key)
    return meta["display_name"] if meta else "General Medicine"


def build_specialty_prompt_preamble(adapter_key: str) -> str:
    """Generates a compact, 512-token constrained domain specialty prompt."""
    if adapter_key == "general" or adapter_key not in CANONICAL_ADAPTERS:
        return (
            "DOMAIN: GENERAL MEDICINE & CLINICAL TRIAGE\n"
            "Provide high-density, actionable clinical guidance with clear explanations and safety cautions.\n"
            "Keep response concise and strictly within 512 tokens.\n\n"
        )

    meta = CANONICAL_ADAPTERS[adapter_key]
    name = meta["display_name"]
    desc = meta["description"]

    return (
        f"SPECIALTY ADAPTER: {name.upper()}\n"
        f"Domain Scope: {desc}.\n"
        f"Clinical Instructions:\n"
        f"1. Focus specifically through the lens of {name}.\n"
        f"2. Structure with: Key Findings/Differentials, Clinical Interpretation, and Recommended Next Steps.\n"
        f"3. Strict token budget: Deliver dense, high-yield answers fitting completely within 512 tokens without cut-off.\n\n"
    )
