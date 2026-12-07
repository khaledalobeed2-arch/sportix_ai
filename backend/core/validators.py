from django.core.exceptions import ValidationError


MAX_IMAGE_UPLOAD_SIZE = 5 * 1024 * 1024


def validate_image_size(image):
    if image.size > MAX_IMAGE_UPLOAD_SIZE:
        raise ValidationError("يجب ألا يتجاوز حجم الصورة 5 ميغابايت.", code="image_too_large")
