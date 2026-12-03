from rest_framework import serializers
from .models import Announcement

VALID_PRIORITIES = ('Low', 'Normal', 'Important', 'High', 'Urgent')


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = '__all__'
        extra_kwargs = {
            'title': {'required': True, 'allow_blank': False},
            'author': {'required': True, 'allow_blank': False},
            'content': {'required': True, 'allow_blank': False},
        }

    def validate_title(self, value):
        val = str(value or '').strip()
        if len(val) < 3 or len(val) > 255:
            raise serializers.ValidationError("Title must be between 3 and 255 characters.")
        return val

    def validate_content(self, value):
        val = str(value or '').strip()
        if len(val) < 5 or len(val) > 5000:
            raise serializers.ValidationError("Content must be between 5 and 5000 characters.")
        return val

    def validate_author(self, value):
        val = str(value or '').strip()
        if len(val) < 2 or len(val) > 100:
            raise serializers.ValidationError("Author must be between 2 and 100 characters.")
        return val

    def validate_priority(self, value):
        val = str(value or '').strip()
        if val not in VALID_PRIORITIES:
            raise serializers.ValidationError(
                f"Priority must be one of: {', '.join(VALID_PRIORITIES)}."
            )
        return val

    def validate_category(self, value):
        if value is None:
            return value
        val = str(value).strip()
        if len(val) > 100:
            raise serializers.ValidationError("Category cannot exceed 100 characters.")
        return val
