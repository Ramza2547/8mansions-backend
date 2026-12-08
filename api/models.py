from django.db import models

# 1. ตารางสำหรับทำระบบ Login
class User(models.Model):
    username = models.CharField(max_length=50, unique=True)
    password_hash = models.CharField(max_length=255)
    role = models.CharField(max_length=20)

    def __str__(self):
        return self.username

# 2. ตารางสำหรับเก็บข้อมูลลูกค้า
class Customer(models.Model):
    room = models.CharField(max_length=10, null=True, blank=True)
    name = models.CharField(max_length=200)
    nationality = models.CharField(max_length=100)
    date_of_birth = models.DateField()

    # ข้อมูลเพิ่มเติมสำหรับ ตม.30 และการติดต่อ (Tenant 1)
    document_no = models.CharField(max_length=50, null=True, blank=True) # เลข Passport หรือ บัตรประชาชน
    gender = models.CharField(max_length=20, null=True, blank=True)      # Male / Female
    phone = models.CharField(max_length=30, null=True, blank=True)       # เบอร์โทรศัพท์

    # ข้อมูลสัญญาเช่า
    lease_start = models.DateField(null=True, blank=True)
    lease_end = models.DateField(null=True, blank=True)

    # คอลัมน์สำหรับ Soft Delete และเวลาอัปเดตล่าสุด
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    # ข้อมูลผู้เช่าคนที่ 2 (ยอมให้ว่างได้ null=True, blank=True)
    name_2 = models.CharField(max_length=255, null=True, blank=True)
    nationality_2 = models.CharField(max_length=100, null=True, blank=True)
    date_of_birth_2 = models.DateField(null=True, blank=True)
    document_no_2 = models.CharField(max_length=50, null=True, blank=True)
    gender_2 = models.CharField(max_length=20, null=True, blank=True)
    phone_2 = models.CharField(max_length=30, null=True, blank=True)

    def __str__(self):
        return self.name

class Feedback(models.Model):
    room = models.CharField(max_length=10)
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Room {self.room} - {self.created_at}"

# ตารางเก็บข้อมูลบิลรายเดือน
class Invoice(models.Model):
    room = models.CharField(max_length=10)
    name = models.CharField(max_length=100)
    dueDate = models.DateField()
    billingMonth = models.CharField(max_length=50)
    roomRental = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    elecBill = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    waterBill = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    remark = models.CharField(max_length=200, blank=True, null=True)
    totalAmount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    isPaid = models.BooleanField(default=False)
    createdAt = models.DateTimeField(auto_now_add=True)
    room_rental_remark = models.CharField(max_length=255, null=True, blank=True)

    def __str__(self):
        return f"Invoice {self.room} - {self.billingMonth}"

# ตารางเก็บต้นทุนค่าไฟการไฟฟ้า (PEA) และประปา (PWA) รายเดือน
class UtilityCost(models.Model):
    billingMonth = models.CharField(max_length=50, unique=True)
    pea_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    pwa_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return f"Utility Cost - {self.billingMonth}"

class HistoryLog(models.Model):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='history_logs')
    timestamp = models.DateTimeField(auto_now_add=True)
    changes = models.JSONField(default=list)

    def __str__(self):
        return f"Log for {self.customer.name} at {self.timestamp}"