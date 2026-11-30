"""
Image validation and preprocessing utilities.
"""

import io
from PIL import Image

ACCEPTED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_MB = 10
MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


def validate_image(data: bytes, content_type: str) -> str:
    """
    Validate uploaded image data.
    Returns an error message string, or empty string if valid.
    """
    if len(data) > MAX_FILE_BYTES:
        return f"Image exceeds the {MAX_FILE_SIZE_MB} MB limit."

    if content_type not in ACCEPTED_MIME_TYPES:
        return f"Unsupported file type '{content_type}'. Use JPEG, PNG, or WebP."

    try:
        img = Image.open(io.BytesIO(data))
        img.verify()  # checks for corruption
    except Exception:
        return "The uploaded file is not a valid image."

    return ""
