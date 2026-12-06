from rest_framework import serializers
from .models import Entity

class EntitySerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField()
    parent_name = serializers.CharField(source='parent.name', read_only=True)
    grandparent_name = serializers.CharField(source='parent.parent.name', read_only=True)

    class Meta:
        model = Entity
        fields = ['id', 'name', 'slug', 'description', 'image_url', 'type', 'parent', 'parent_name', 'grandparent_name', 'children', 'is_popular']

    def get_children(self, obj):
        return EntitySerializer(obj.children.all(), many=True).data
