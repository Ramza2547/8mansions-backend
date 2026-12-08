from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import viewsets
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser

from .models import User, Customer, Feedback, Invoice, UtilityCost, HistoryLog
from .serializers import (
    CustomerSerializer,
    FeedbackSerializer,
    InvoiceSerializer,
    UtilityCostSerializer,
    HistoryLogSerializer,
)

import cv2
import pytesseract
import numpy as np
import re
from datetime import datetime
from nltk.sentiment import SentimentIntensityAnalyzer
import nltk
import os
import joblib
import difflib

# ==========================================
# 1. ฟังก์ชันสำหรับระบบ Login
# ==========================================
@api_view(['POST'])
def login_api(request):
    req_username = request.data.get('username')
    req_password = request.data.get('password')
    
    print("\n--- DEBUG LOGIN ---")
    print(f"1. ชื่อที่ React ส่งมา: '{req_username}'")
    print(f"2. รหัสที่ React ส่งมา: '{req_password}'")
    
    try:
        user = User.objects.get(username=req_username, password_hash=req_password)
        print("3. ผลลัพธ์: สำเร็จ! เจอข้อมูลในฐานข้อมูล")
        return Response({
            "status": "success",
            "role": user.role
        })
    except User.DoesNotExist:
        print("3. ผลลัพธ์: ล้มเหลว! หาในฐานข้อมูลไม่เจอ")
        return Response({"status": "error", "message": "Wrong Username Or Password"}, status=400)

# ==========================================
# 2. ฟังก์ชันจัดการข้อมูลลูกค้า
# ==========================================
@api_view(['GET', 'POST'])
def customer_list(request):
    if request.method == 'GET':
        customers = Customer.objects.filter(is_active=True)
        serializer = CustomerSerializer(customers, many=True)
        return Response(serializer.data)
        
    elif request.method == 'POST':
        serializer = CustomerSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

# ==========================================
# 3. ฟังก์ชันลบข้อมูลลูกค้าแบบซ่อน (Soft Delete)
# ==========================================
@api_view(['PUT', 'DELETE'])
def customer_soft_delete(request, pk):
    try:
        customer = Customer.objects.get(pk=pk)
    except Customer.DoesNotExist:
        return Response(status=404)
        
    customer.is_active = False
    customer.save()
    return Response(status=204)

# ==========================================
# 4. ฟังก์ชันแก้ไขข้อมูลลูกค้า (Update)
# ==========================================
@api_view(['PUT'])
def customer_update(request, pk):
    try:
        customer = Customer.objects.get(pk=pk)
    except Customer.DoesNotExist:
        return Response(status=404)
        
    serializer = CustomerSerializer(customer, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=400)

class FeedbackViewSet(viewsets.ModelViewSet):
    queryset = Feedback.objects.all().order_by('-created_at')
    serializer_class = FeedbackSerializer

class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.all().order_by('-createdAt')
    serializer_class = InvoiceSerializer

class UtilityCostViewSet(viewsets.ModelViewSet):
    queryset = UtilityCost.objects.all()
    serializer_class = UtilityCostSerializer
    lookup_field = 'billingMonth'

class HistoryLogViewSet(viewsets.ModelViewSet):
    serializer_class = HistoryLogSerializer

    def get_queryset(self):
        queryset = HistoryLog.objects.all().order_by('-timestamp')
        customer_id = self.request.query_params.get('customer', None)
        if customer_id is not None:
            queryset = queryset.filter(customer_id=customer_id)
        return queryset

# ==========================================
# 🌟 ระบบ OCR พาสปอร์ตและบัตรประชาชน (ดึง Document No. + Gender + รองรับยศราชการ)
# ==========================================
if os.name == 'nt':
    pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

# ตารางแปลงรหัสประเทศ (ISO 3166-1 alpha-3 จาก MRZ และ alpha-2) เป็นชื่อเต็ม
COUNTRY_CODE_MAP = {
    'THA': 'Thailand', 'TH': 'Thailand',
    'RUS': 'Russia', 'RU': 'Russia',
    'JPN': 'Japan', 'JP': 'Japan',
    'CHN': 'China', 'CN': 'China',
    'USA': 'United States', 'US': 'United States',
    'GBR': 'United Kingdom', 'GB': 'United Kingdom', 'UK': 'United Kingdom',
    'DEU': 'Germany', 'D': 'Germany', 'DE': 'Germany',
    'FRA': 'France', 'FR': 'France',
    'AUS': 'Australia', 'AU': 'Australia',
    'KOR': 'South Korea', 'KR': 'South Korea',
    'IND': 'India', 'IN': 'India',
    'MYS': 'Malaysia', 'MY': 'Malaysia',
    'SGP': 'Singapore', 'SG': 'Singapore',
    'IDN': 'Indonesia', 'ID': 'Indonesia',
    'VNM': 'Vietnam', 'VN': 'Vietnam',
    'PHL': 'Philippines', 'PH': 'Philippines',
    'MMR': 'Myanmar', 'MM': 'Myanmar',
    'LAO': 'Laos', 'LA': 'Laos',
    'KHM': 'Cambodia', 'KH': 'Cambodia',
    'TWN': 'Taiwan', 'TW': 'Taiwan',
    'HKG': 'Hong Kong', 'HK': 'Hong Kong',
    'CAN': 'Canada', 'CA': 'Canada',
    'NZL': 'New Zealand', 'NZ': 'New Zealand',
    'ITA': 'Italy', 'IT': 'Italy',
    'ESP': 'Spain', 'ES': 'Spain',
    'NLD': 'Netherlands', 'NL': 'Netherlands',
    'SWE': 'Sweden', 'SE': 'Sweden',
    'NOR': 'Norway', 'NO': 'Norway',
    'DNK': 'Denmark', 'DK': 'Denmark',
    'FIN': 'Finland', 'FI': 'Finland',
    'CHE': 'Switzerland', 'CH': 'Switzerland',
    'AUT': 'Austria', 'AT': 'Austria',
    'BEL': 'Belgium', 'BE': 'Belgium',
    'POL': 'Poland', 'PL': 'Poland',
    'UKR': 'Ukraine', 'UA': 'Ukraine',
    'KAZ': 'Kazakhstan', 'KZ': 'Kazakhstan',
    'ISR': 'Israel', 'IL': 'Israel',
    'ARE': 'United Arab Emirates', 'AE': 'United Arab Emirates',
    'SAU': 'Saudi Arabia', 'SA': 'Saudi Arabia',
    'TUR': 'Turkey', 'TR': 'Turkey',
    'BRA': 'Brazil', 'BR': 'Brazil',
    'ZAF': 'South Africa', 'ZA': 'South Africa',
    'IRL': 'Ireland', 'IE': 'Ireland',
    'PRT': 'Portugal', 'PT': 'Portugal',
}

class PassportOCRView(APIView):
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get('passport_image')
        doc_type = request.data.get('doc_type', 'Passport') 

        if not file_obj:
            return Response({'error': 'ไม่พบไฟล์รูปภาพ'}, status=400)

        try:
            # ประมวลผลภาพในหน่วยความจำโดยไม่บันทึกไฟล์ลงเซิร์ฟเวอร์ (PDPA Compliance)
            file_bytes = np.asarray(bytearray(file_obj.read()), dtype=np.uint8)
            img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
            gray_img = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

            custom_config = r'--oem 3 --psm 6'
            extracted_text = pytesseract.image_to_string(gray_img, lang='eng', config=custom_config)

            if doc_type == 'ID Card':
                raw_name = ""
                raw_last_name = ""
                dob_formatted = ""
                document_no = ""
                gender = ""
                has_eng_rank = False
                lines = extracted_text.split('\n')

                # ดึงเลขประจำตัวประชาชนไทย 13 หลัก
                id_match = re.search(r'\b(\d[\s-]?\d{4}[\s-]?\d{5}[\s-]?\d{2}[\s-]?\d)\b', extracted_text)
                if id_match:
                    document_no = re.sub(r'[^0-9]', '', id_match.group(1))

                # ชุดคำนำหน้าและยศภาษาอังกฤษบนบัตรประชาชนไทย (ตัดจากด้านหน้าทีละคำโดยต้องมีชื่อตามหลัง)
                paren_gender_pattern = re.compile(
                    r'^(\(\s*female\s*\)|\(\s*f\s*\)|\(\s*m\s*\))[\.\s/\-]*(?=[A-Za-z(])',
                    re.IGNORECASE
                )
                prefix_pattern = re.compile(
                    r'^(female|mr|mrs|miss|ms|master|'
                    r'acting|pol|gen|lt|maj|col|capt|sub|sgt|cpl|pfc|pvt|const|sen|sr|'
                    r'adm|vadm|radm|cdr|lcdr|c\.?p\.?o\.?[123]?|p\.?o\.?[123]?|s\.?m\.?[123]?|jg|sea|'
                    r'acm|am|avm|gp|wg|sqn|ldr|flt|flg|plt|off|f\.?s\.?[123]?|l\.?a\.?c|wo|'
                    r'l/c|1st|2nd|3rd|dr|prof|m\.?r|m\.?l|m\.?c)'
                    r'(?:[\.\s/\-]+)(?=[A-Za-z(])',
                    re.IGNORECASE
                )

                male_titles = {'mr', 'master', '(m)'}
                female_titles = {'mrs', 'miss', 'ms', 'female', '(female)', '(f)'}
                non_rank_titles = male_titles | female_titles | {'dr', 'prof', 'mr', 'ml', 'mc'}

                for i, line in enumerate(lines):
                    dob_match = re.search(r'(\d{1,2})\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})', line, re.IGNORECASE)
                    if dob_match and not dob_formatted:
                        day = dob_match.group(1).zfill(2)
                        month_str = dob_match.group(2).lower()[:3]
                        year = int(dob_match.group(3))

                        months_map = {'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04', 'may': '05', 'jun': '06',
                                      'jul': '07', 'aug': '08', 'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'}
                        month = months_map.get(month_str, '01')
                        if year > 2400: year -= 543
                        dob_formatted = f"{year}-{month}-{day}"

                    line_lower = line.lower()
                    if 'name' in line_lower and 'last' not in line_lower and not raw_name:
                        idx = line_lower.find('name')
                        text_after = re.sub(r'^[^A-Za-z(]+', '', line[idx+4:]).strip()

                        # วนลูปเก็บและตัดคำนำหน้า/ยศทั้งหมดออกจากด้านหน้าชื่อ
                        while True:
                            m = paren_gender_pattern.match(text_after) or prefix_pattern.match(text_after)
                            if not m:
                                break
                            token = re.sub(r'[\.\s]', '', m.group(1).lower())
                            if token in female_titles:
                                gender = 'Female'
                            elif token in male_titles and not gender:
                                gender = 'Male'
                            elif token not in non_rank_titles:
                                has_eng_rank = True
                            text_after = text_after[m.end():].strip()

                        eng_text = re.sub(r'[^A-Za-z\s]', '', text_after).strip()
                        words = [w for w in eng_text.split() if len(w) >= 2]
                        raw_name = " ".join(words)
                        
                        for j in range(1, 4):
                            if i + j < len(lines):
                                next_line = lines[i+j]
                                cln_next = re.sub(r'[^A-Za-z\s]', '', next_line).strip()
                                if not cln_next: continue
                                
                                ignore_words = ['last', 'name', 'lest', 'lasi', 'lestoame', 'lastname', 'surname', 'ae', 'ee', 'of', 'boas', 'det', 'af', 'po', 'late']
                                words_next = [w for w in cln_next.split() if w.lower() not in ignore_words]
                                
                                valid_last_names = [w for w in words_next if len(w) >= 3]
                                
                                if valid_last_names:
                                    raw_last_name = " ".join(words_next)
                                    break

                # หากฝั่งอังกฤษยังระบุเพศไม่ได้ (เช่น เป็นยศทหาร/ตำรวจ/ว่าที่ร้อยตรี) ให้ตรวจฝั่งภาษาไทยเสริม
                if not gender:
                    has_thai_rank = False
                    try:
                        thai_text = pytesseract.image_to_string(gray_img, lang='tha', config=custom_config)
                        # อ่านเฉพาะส่วนชื่อด้านบน (ก่อนวันเกิดและที่อยู่) ป้องกันคำจากที่อยู่มาทำให้เพี้ยน
                        thai_header = re.split(r'เกิดวันที่|ที่อยู่|ศาสนา', thai_text)[0]

                        thai_female_pattern = r'(หญิง|นางสาว|น\.?\s*ส\.?|นาง|ด\.?\s*ญ\.?|เด็กหญิง)'
                        thai_male_pattern = r'(นาย|ด\.?\s*ช\.?|เด็กชาย)'
                        thai_rank_pattern = r'(พล\.?[อตท]\.?|พ\.?[อตท]\.?|ร\.?[อตท]\.?|จ\.?ส\.?[อตท]\.?|ส\.?[อตท]\.?|ด\.?ต\.?|น\.?[อตท]\.?|พ\.?จ\.?[อตท]\.?|จ\.?[อตท]\.?|ว่าที่|พลฯ|พลตำรวจ|พลทหาร)'

                        if re.search(thai_female_pattern, thai_header):
                            gender = 'Female'
                        elif re.search(thai_male_pattern, thai_header):
                            gender = 'Male'
                        elif re.search(thai_rank_pattern, thai_header):
                            has_thai_rank = True
                    except Exception:
                        pass

                    # หากตรวจพบยศทหาร/ตำรวจ แต่ไม่พบคำว่า "หญิง" หรือ "Female" ให้ระบุเป็น Male
                    if not gender and (has_eng_rank or has_thai_rank):
                        gender = 'Male'

                full_name = f"{raw_name} {raw_last_name}".strip()
                full_name = " ".join(full_name.split()).title()

                return Response({
                    'name': full_name,
                    'nationality': 'Thailand',
                    'date_of_birth': dob_formatted,
                    'document_no': document_no,
                    'gender': gender
                })

            # กรณีพาสปอร์ต (มาตรฐาน ICAO TD3 MRZ)
            lines = extracted_text.split('\n')
            mrz_lines = [line.replace(" ", "") for line in lines if '<' in line and len(line) > 30]

            if len(mrz_lines) < 2:
                return Response({'error': 'ระบบหาแถบ MRZ ไม่เจอ กรุณาอัปโหลดรูปที่ชัดเจน หรือกรอกข้อมูลด้วยตนเอง'}, status=400)

            line1 = mrz_lines[0]
            line2 = mrz_lines[1]

            name_field = line1[5:]
            name_parts = name_field.split('<<')
            
            surname = name_parts[0].replace('<', ' ').strip()
            given_name = ""
            if len(name_parts) > 1:
                given_name = name_parts[1].replace('<', ' ').strip()

            full_name = f"{given_name} {surname}".strip().title()

            document_no = ""
            nationality = ""
            dob_formatted = ""
            gender = ""

            if len(line2) >= 9:
                # ตำแหน่ง 0-8 คือเลขหนังสือเดินทาง (Passport No.)
                document_no = line2[0:9].replace('<', '').upper().strip()

            if len(line2) >= 20:
                nat_code = line2[10:13].replace('<', '').upper().strip()
                # แปลงรหัสประเทศเป็นชื่อเต็ม (ถ้าไม่เจอในตารางให้ใช้รหัสเดิม)
                nationality = COUNTRY_CODE_MAP.get(nat_code, nat_code)
                
                dob_raw = line2[13:19]
                if dob_raw.isdigit():
                    year = int(dob_raw[0:2])
                    month = dob_raw[2:4]
                    day = dob_raw[4:6]
                    current_year = int(datetime.now().strftime("%y"))
                    full_year = 2000 + year if year <= current_year else 1900 + year
                    dob_formatted = f"{full_year}-{month}-{day}"

            if len(line2) >= 21:
                # ตำแหน่ง 20 คือเพศตามมาตรฐาน ICAO (M / F / <)
                sex_code = line2[20].upper()
                if sex_code == 'M':
                    gender = 'Male'
                elif sex_code == 'F':
                    gender = 'Female'

            return Response({
                'name': full_name,
                'nationality': nationality,
                'date_of_birth': dob_formatted,
                'document_no': document_no,
                'gender': gender
            })
            
        except Exception as e:
            import traceback
            print("🚨 OCR Error Detail:", traceback.format_exc()) 
            return Response({'error': f'การประมวลผลผิดพลาด: {str(e)}'}, status=500)

# ==========================================
# 🌟 ระบบ Sentiment Analysis & 4-Level Repair Classification
# ==========================================
nltk.download('vader_lexicon', quiet=True)

class SentimentAnalysisView(APIView):
    def post(self, request):
        text = request.data.get('text', '')
        if not text:
            return Response({'error': 'ไม่พบข้อความ'}, status=400)

        # 1. ทำความสะอาดข้อความและแก้คำพิมพ์ผิด (Typo Normalization)
        cleaned_text = re.sub(r'(.)\1{2,}', r'\1\1', text.lower())

        positive_keywords = [
            'fast', 'good', 'great', 'awesome', 'amazing', 'excellent',
            'love', 'best', 'clean', 'nice', 'thank', 'helpful', 'friendly'
        ]
        negative_keywords = [
            'bad', 'slow', 'terrible', 'worst', 'awful', 'dirty',
            'noisy', 'rude', 'angry', 'disappointed', 'horrible'
        ]

        major_long_keywords = [
            'aircon', 'air condition', ' ac ', 'a/c', 'leak', 'leaking', 'plumbing',
            'pipe', 'electrical', 'wiring', 'water heater', 'heater',
            'fridge', 'refrigerator', 'flood', 'roof', 'ceiling', 'sewage'
        ]
        major_quick_keywords = [
            'power', 'breaker', 'clogged', 'toilet', 'drain', 'broken door', 'door lock', 'lock'
        ]
        minor_long_keywords = [
            'paint', 'curtain', 'furniture', 'bed', 'mattress', 'table', 'chair', 'cabinet', 'remote'
        ]
        minor_quick_keywords = [
            'bulb', 'light', 'lamp', 'key', 'wifi', 'wi-fi', 'internet',
            'faucet', 'tap', 'battery', 'handle', 'repair', 'fix', 'broken', 'not working', 'water'
        ]

        ambiguous_words = {'water', 'light', 'paint', 'power', 'lock', 'table', 'chair', 'pipe'}
        single_word_vocab = [
            w for w in (
                positive_keywords + negative_keywords +
                major_long_keywords + major_quick_keywords +
                minor_long_keywords + minor_quick_keywords
            )
            if ' ' not in w and len(w) >= 4 and w not in ambiguous_words
        ]

        tokens = re.findall(r"[a-z0-9'/-]+", cleaned_text)
        corrected_tokens = []
        for token in tokens:
            if len(token) >= 4 and token not in single_word_vocab:
                matches = difflib.get_close_matches(token, single_word_vocab, n=1, cutoff=0.82)
                if matches:
                    corrected_tokens.append(matches[0])
                    continue
            corrected_tokens.append(token)

        normalized_text = " ".join(corrected_tokens)
        padded_text = f" {normalized_text} "

        # 2. วิเคราะห์อารมณ์ความรู้สึก (Sentiment) เฉพาะ 3 ค่ามาตรฐาน
        sia = SentimentIntensityAnalyzer()
        score = sia.polarity_scores(normalized_text)
        compound = score['compound']

        has_positive = any(k in padded_text for k in positive_keywords)
        has_negative = any(k in padded_text for k in negative_keywords)

        if has_negative or compound <= -0.3:
            sentiment_label = "Negative"
            sentiment_text = "🔴 เชิงลบ (Negative)"
        elif has_positive or compound >= 0.3:
            sentiment_label = "Positive"
            sentiment_text = "🟢 เชิงบวก (Positive)"
        else:
            sentiment_label = "Neutral"
            sentiment_text = "⚪ ทั่วไป (Neutral)"

        # 3. วิเคราะห์การแจ้งซ่อม (Repair) แยกเป็น 4 ระดับ
        if any(k in padded_text for k in major_long_keywords):
            is_repair = True
            repair_level = "Major / Long-Term"
        elif any(k in padded_text for k in major_quick_keywords):
            is_repair = True
            repair_level = "Major / Quick Fix"
        elif any(k in padded_text for k in minor_long_keywords):
            is_repair = True
            repair_level = "Minor / Long-Term"
        elif any(k in padded_text for k in minor_quick_keywords):
            is_repair = True
            repair_level = "Minor / Quick Fix"
        else:
            is_repair = False
            repair_level = "None"

        return Response({
            'sentiment': sentiment_text,
            'sentiment_label': sentiment_label,
            'score': compound,
            'is_repair': is_repair,
            'repair_level': repair_level,
            'normalized_text': normalized_text
        })

# ==========================================
# 🌟 ระบบโหลดโมเดล Machine Learning
# ==========================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model_floor_path = os.path.join(BASE_DIR, 'ml_model_floor.pkl')
model_view_path = os.path.join(BASE_DIR, 'ml_model_view.pkl')

try:
    ml_model_floor = joblib.load(model_floor_path)
    ml_model_view = joblib.load(model_view_path)
    print("✅ ML Models loaded successfully!")
except Exception as e:
    print(f"⚠️ Warning: Could not load ML models. Error: {e}")
    ml_model_floor, ml_model_view = None, None

# ==========================================
# 🌟 API แนะนำห้องพักด้วย AI
# ==========================================
class RecommendRoomView(APIView):
    def post(self, request):
        
        def safe_int(val, default_val):
            try:
                if val == "" or val is None:
                    return default_val
                return int(val)
            except (ValueError, TypeError):
                return default_val

        age = safe_int(request.data.get('age'), 25)
        gender = safe_int(request.data.get('gender'), 0) 
        budget = safe_int(request.data.get('budget'), 15000)
        occupants = safe_int(request.data.get('occupants'), 1)
        duration = safe_int(request.data.get('duration'), 12)
        occupation = safe_int(request.data.get('occupation'), 1)
        personality = safe_int(request.data.get('personality'), 0)
        wfh = safe_int(request.data.get('wfh'), 0)
        vehicle = safe_int(request.data.get('vehicle'), 0)
        luggage = safe_int(request.data.get('luggage'), 0)

        age2 = safe_int(request.data.get('age2'), age) 
        gender2 = safe_int(request.data.get('gender2'), 1)
        occupation2 = safe_int(request.data.get('occupation2'), occupation)
        personality2 = safe_int(request.data.get('personality2'), personality)

        all_rooms = [
            {"Room_ID": "A1", "Floor": 1, "View_Type": "Sunset", "Price": 12000},
            {"Room_ID": "B1", "Floor": 1, "View_Type": "Sunrise", "Price": 13000},
            {"Room_ID": "C1", "Floor": 1, "View_Type": "No sunlight", "Price": 11000},
            {"Room_ID": "D1", "Floor": 1, "View_Type": "No sunlight", "Price": 11000},
            {"Room_ID": "A2", "Floor": 2, "View_Type": "Sunset", "Price": 14000},
            {"Room_ID": "B2", "Floor": 2, "View_Type": "Sunrise", "Price": 15000},
            {"Room_ID": "C2", "Floor": 2, "View_Type": "No sunlight", "Price": 12000},
            {"Room_ID": "D2", "Floor": 2, "View_Type": "No sunlight", "Price": 12000},
        ]

        active_customers = Customer.objects.filter(is_active=True)
        occupied_rooms = []
        for customer in active_customers:
            room_val = str(getattr(customer, 'room_number', getattr(customer, 'room', '')))
            room_val = room_val.replace('Room', '').strip()
            if room_val:
                occupied_rooms.append(room_val)

        available_rooms = [r for r in all_rooms if r['Room_ID'] not in occupied_rooms]

        predicted_floor_1, predicted_view_1 = 1, "Sunrise"
        predicted_floor_2, predicted_view_2 = 1, "Sunrise"
        
        if ml_model_floor and ml_model_view:
            try:
                features_1 = [[age, gender, budget, occupants, duration, occupation, personality, wfh, vehicle, luggage]]
                predicted_floor_1 = ml_model_floor.predict(features_1)[0]
                predicted_view_1 = ml_model_view.predict(features_1)[0]
                
                if occupants == 2:
                    features_2 = [[age2, gender2, budget, occupants, duration, occupation2, personality2, wfh, vehicle, luggage]]
                    predicted_floor_2 = ml_model_floor.predict(features_2)[0]
                    predicted_view_2 = ml_model_view.predict(features_2)[0]
            except Exception as e:
                print(f"⚠️ AI Prediction Error: {e}")

        recommended = []
        for room in available_rooms:
            if room['Price'] > budget:
                continue
            
            score1 = 0
            if room['Floor'] == predicted_floor_1: score1 += 40
            if room['View_Type'] == predicted_view_1: score1 += 40
            
            base_score = score1
            
            if occupants == 2:
                score2 = 0
                if room['Floor'] == predicted_floor_2: score2 += 40
                if room['View_Type'] == predicted_view_2: score2 += 40
                base_score = (score1 + score2) / 2 
            
            price_diff = budget - room['Price']
            price_bonus = min(20, (price_diff / budget) * 20) if price_diff > 0 else 0
            
            room['raw_score'] = base_score + price_bonus
            recommended.append(room)

        recommended = sorted(recommended, key=lambda x: (x['raw_score'], -x['Price']), reverse=True)

        for i, room in enumerate(recommended):
            int_score = int(min(100, room['raw_score'])) 
            if i == 0:
                final_score = int_score if int_score >= 90 else (95 if int_score > 70 else 85)
            else:
                prev_score = recommended[i-1]['Matching_Score']
                final_score = min(int_score, prev_score - 1)
            
            room['Matching_Score'] = max(1, final_score) 
            del room['raw_score'] 

        ai_msg_floor = f"{int(predicted_floor_1)}" if occupants == 1 else f"{int(predicted_floor_1)} and {int(predicted_floor_2)}"
        ai_msg_view = f"{predicted_view_1}" if occupants == 1 else f"{predicted_view_1} / {predicted_view_2}"

        return Response({
            "message": "AI Dual Recommendation",
            "ai_prediction": {"preferred_floor": ai_msg_floor, "preferred_view": ai_msg_view},
            "total_matches": len(recommended),
            "recommended_rooms": recommended
        })