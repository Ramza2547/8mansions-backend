from rest_framework import serializers
from .models import Customer, Feedback, Invoice, UtilityCost, HistoryLog

class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = '__all__'

class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = '__all__'

class InvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Invoice
        fields = '__all__'

class UtilityCostSerializer(serializers.ModelSerializer):
    class Meta:
        model = UtilityCost
        fields = '__all__'

class HistoryLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = HistoryLog
        fields = '__all__'