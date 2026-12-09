import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

// รายการรหัสโทรศัพท์ประเทศ (รองรับสัญชาติหลักและประเทศในระบบ OCR)
const COUNTRY_DIAL_CODES = [
  { iso: 'TH', name: 'Thailand', dial: '+66' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'AT', name: 'Austria', dial: '+43' },
  { iso: 'BE', name: 'Belgium', dial: '+32' },
  { iso: 'BR', name: 'Brazil', dial: '+55' },
  { iso: 'KH', name: 'Cambodia', dial: '+855' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'DK', name: 'Denmark', dial: '+45' },
  { iso: 'FI', name: 'Finland', dial: '+358' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'HK', name: 'Hong Kong', dial: '+852' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'ID', name: 'Indonesia', dial: '+62' },
  { iso: 'IE', name: 'Ireland', dial: '+353' },
  { iso: 'IL', name: 'Israel', dial: '+972' },
  { iso: 'IT', name: 'Italy', dial: '+39' },
  { iso: 'JP', name: 'Japan', dial: '+81' },
  { iso: 'KZ', name: 'Kazakhstan', dial: '+7' },
  { iso: 'LA', name: 'Laos', dial: '+856' },
  { iso: 'MY', name: 'Malaysia', dial: '+60' },
  { iso: 'MM', name: 'Myanmar', dial: '+95' },
  { iso: 'NL', name: 'Netherlands', dial: '+31' },
  { iso: 'NZ', name: 'New Zealand', dial: '+64' },
  { iso: 'NO', name: 'Norway', dial: '+47' },
  { iso: 'PH', name: 'Philippines', dial: '+63' },
  { iso: 'PL', name: 'Poland', dial: '+48' },
  { iso: 'PT', name: 'Portugal', dial: '+351' },
  { iso: 'RU', name: 'Russia', dial: '+7' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { iso: 'SG', name: 'Singapore', dial: '+65' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
  { iso: 'KR', name: 'South Korea', dial: '+82' },
  { iso: 'ES', name: 'Spain', dial: '+34' },
  { iso: 'SE', name: 'Sweden', dial: '+46' },
  { iso: 'CH', name: 'Switzerland', dial: '+41' },
  { iso: 'TW', name: 'Taiwan', dial: '+886' },
  { iso: 'TR', name: 'Turkey', dial: '+90' },
  { iso: 'UA', name: 'Ukraine', dial: '+380' },
  { iso: 'AE', name: 'United Arab Emirates', dial: '+971' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'US', name: 'United States', dial: '+1' },
  { iso: 'VN', name: 'Vietnam', dial: '+84' },
];

// หา ISO code จากชื่อสัญชาติที่ OCR อ่านได้
const getIsoByNationality = (nationality) => {
  if (!nationality) return 'TH';
  const target = nationality.toLowerCase().trim();
  const found = COUNTRY_DIAL_CODES.find(
    (c) => c.name.toLowerCase() === target || c.iso.toLowerCase() === target
  );
  return found ? found.iso : 'TH';
};

const getDialByIso = (iso) => {
  const found = COUNTRY_DIAL_CODES.find((c) => c.iso === iso);
  return found ? found.dial : '+66';
};

// จัดรูปแบบเบอร์ท้องถิ่น: ตัดอักขระที่ไม่ใช่ตัวเลข, ตัดเลข 0 นำหน้า และเว้นวรรค (เช่น 905555555 -> 90 555 5555)
const formatLocalPhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '').replace(/^0+/, '').slice(0, 15);
  if (!digits) return '';
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 9) return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)} ${digits.slice(10)}`.trim();
};

const buildFullPhone = (iso, localInput) => {
  const formatted = formatLocalPhone(localInput);
  if (!formatted) return '';
  return `${getDialByIso(iso)} ${formatted}`;
};

function GuestForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef(null);
  
  const ocrData = location.state?.ocrData || null;
  const initialHasSecondTenant = location.state?.hasSecondTenant || false;

  const [hasSecondTenant, setHasSecondTenant] = useState(initialHasSecondTenant);
  const [duration, setDuration] = useState('');

  // State แยกรหัสประเทศและตัวเลขเบอร์โทรสำหรับผู้เช่า 1 และ 2
  const [phoneIso1, setPhoneIso1] = useState('TH');
  const [phoneLocal1, setPhoneLocal1] = useState('');
  const [phoneIso2, setPhoneIso2] = useState('TH');
  const [phoneLocal2, setPhoneLocal2] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    nationality: '',
    date_of_birth: '',
    document_no: '',
    gender: '',
    phone: '',
    lease_start: '',
    lease_end: '',
    name_2: '',
    nationality_2: '',
    date_of_birth_2: '',
    document_no_2: '',
    gender_2: '',
    phone_2: '',
  });

  const formatDateToDMY = (dateObj) => {
    if (!dateObj || isNaN(dateObj.getTime())) return '';
    return dateObj.toLocaleDateString('en-GB', {
      day: '2-digit', 
      month: 'long', 
      year: 'numeric'
    });
  };

  const parseDMYToDate = (dateStr) => {
    if (!dateStr) return null;

    if (dateStr.includes('/')) {
      const [d, m, y] = dateStr.split('/');
      return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
    }

    if (dateStr.includes('-')) {
      const [y, m, d] = dateStr.split('-');
      return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
    }

    const dateObj = new Date(dateStr);
    return isNaN(dateObj.getTime()) ? null : dateObj;
  };

  useEffect(() => {
    if (ocrData) {
      const nat1 = ocrData.tenant1?.nationality || '';
      const nat2 = ocrData.tenant2?.nationality || '';

      if (nat1) setPhoneIso1(getIsoByNationality(nat1));
      if (nat2) setPhoneIso2(getIsoByNationality(nat2));

      setFormData(prev => ({
        ...prev,
        name: ocrData.tenant1?.name || '',
        nationality: nat1,
        date_of_birth: formatDateToDMY(parseDMYToDate(ocrData.tenant1?.date_of_birth)),
        document_no: ocrData.tenant1?.document_no || '',
        gender: ocrData.tenant1?.gender || '',
        name_2: ocrData.tenant2?.name || '',
        nationality_2: nat2,
        date_of_birth_2: formatDateToDMY(parseDMYToDate(ocrData.tenant2?.date_of_birth)),
        document_no_2: ocrData.tenant2?.document_no || '',
        gender_2: ocrData.tenant2?.gender || '',
      }));
    }
  }, [ocrData]);

  const calculateEndDate = (startDateStr, months) => {
    if (!startDateStr || !months) return '';
    const dateObj = parseDMYToDate(startDateStr);
    if (!dateObj) return '';
    
    dateObj.setMonth(dateObj.getMonth() + parseInt(months, 10));
    return formatDateToDMY(dateObj);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'duration') {
      setDuration(value);
      setFormData({ ...formData, lease_end: calculateEndDate(formData.lease_start, value) });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  // จัดการรหัสประเทศและเบอร์โทรผู้เช่า 1
  const handlePhoneIso1Change = (e) => {
    const newIso = e.target.value;
    setPhoneIso1(newIso);
    setFormData((prev) => ({ ...prev, phone: buildFullPhone(newIso, phoneLocal1) }));
  };

  const handlePhoneLocal1Change = (e) => {
    const cleaned = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 15);
    setPhoneLocal1(cleaned);
    setFormData((prev) => ({ ...prev, phone: buildFullPhone(phoneIso1, cleaned) }));
  };

  // จัดการรหัสประเทศและเบอร์โทรผู้เช่า 2
  const handlePhoneIso2Change = (e) => {
    const newIso = e.target.value;
    setPhoneIso2(newIso);
    setFormData((prev) => ({ ...prev, phone_2: buildFullPhone(newIso, phoneLocal2) }));
  };

  const handlePhoneLocal2Change = (e) => {
    const cleaned = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 15);
    setPhoneLocal2(cleaned);
    setFormData((prev) => ({ ...prev, phone_2: buildFullPhone(phoneIso2, cleaned) }));
  };

  const handleDobChange = (date, isSecondTenant = false) => {
    const fieldName = isSecondTenant ? 'date_of_birth_2' : 'date_of_birth';
    if (!date) {
      setFormData({ ...formData, [fieldName]: '' });
      return;
    }
    setFormData({ ...formData, [fieldName]: formatDateToDMY(date) });
  };

  const handleDateChange = (date) => {
    if (!date) {
      setFormData({ ...formData, lease_start: '', lease_end: '' });
      return;
    }
    const dmy = formatDateToDMY(date);
    setFormData({ ...formData, lease_start: dmy, lease_end: calculateEndDate(dmy, duration) });
  };

  const handleNext = () => {
    if (formRef.current && !formRef.current.reportValidity()) {
      return;
    }
    const finalFormData = {
      ...formData,
      phone: buildFullPhone(phoneIso1, phoneLocal1),
      phone_2: hasSecondTenant ? buildFullPhone(phoneIso2, phoneLocal2) : '',
    };
    navigate('/recommend-room', { state: { formData: finalFormData, duration, hasSecondTenant } });
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F0F0F0] font-sans">
      <nav className="sticky top-0 z-50 w-full bg-[#8FAFC1] shadow-md">
        <div className="flex justify-between items-stretch w-full min-h-[60px] sm:min-h-[80px]">
          <div className="flex gap-4 sm:gap-10 items-center px-[5%]">
            <span onClick={() => navigate('/')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium hover:underline">Home</span>
            <span onClick={() => navigate('/booking')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium underline">Booking</span>
            <span onClick={() => navigate('/comment')} className="cursor-pointer text-[14px] sm:text-[18px] font-medium hover:underline">Comment</span>
          </div>
          <div className="bg-black px-4 sm:px-[30px] flex items-center justify-center">
            <img src="/logo.png" alt="Logo" className="h-[40px] sm:h-[70px] w-auto block" />
          </div>
        </div>
      </nav>

      <div className="flex-1 flex justify-center items-center p-4 sm:p-6">
        <div className="bg-white p-5 sm:p-8 rounded-lg shadow-xl w-full max-w-lg my-4 sm:my-8">
          <form
            ref={formRef}
            onSubmit={(e) => e.preventDefault()}
            autoComplete="off"
            data-form-type="other"
            className="flex flex-col gap-4 sm:gap-5"
          >
            
            {/* Tenant 1 */}
            <div className="p-4 bg-gray-50 border rounded-lg">
              <h3 className="font-bold border-b pb-2 mb-3 text-[#2C3E50] text-sm sm:text-base">Tenant 1 (ผู้เช่าหลัก)</h3>
              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Name (ชื่อ-นามสกุล)</label>
                  <input type="text" name="name" autoComplete="off" placeholder="Name - Surname" required value={formData.name} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Passport / National ID (เลขพาสปอร์ต / บัตรประชาชน)</label>
                  <input type="text" name="document_no" autoComplete="off" data-lpignore="true" placeholder="e.g. AA1234567 or 1100100123456" required value={formData.document_no} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Gender (เพศ)</label>
                    <select name="gender" autoComplete="off" required value={formData.gender} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer">
                      <option value="" disabled>Select Gender</option>
                      <option value="Male">Male (ชาย)</option>
                      <option value="Female">Female (หญิง)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Nationality (สัญชาติ)</label>
                    <input type="text" name="nationality" autoComplete="off" placeholder="Nationality" required value={formData.nationality} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Date of Birth (วันเกิด)</label>
                  <div className="w-full">
                    <DatePicker 
                      selected={parseDMYToDate(formData.date_of_birth)} 
                      onChange={(date) => handleDobChange(date, false)} 
                      dateFormat="dd MMMM yyyy"
                      placeholderText="DD Month YYYY"
                      autoComplete="off"
                      showMonthDropdown
                      showYearDropdown
                      dropdownMode="select"
                      yearDropdownItemNumber={100}
                      scrollableYearDropdown
                      maxDate={new Date()}
                      className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer"
                      wrapperClassName="w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">
                    Phone Number (เบอร์โทรศัพท์)
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={phoneIso1}
                      onChange={handlePhoneIso1Change}
                      autoComplete="off"
                      className="w-[140px] sm:w-[165px] shrink-0 p-2 text-xs sm:text-sm border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer font-medium"
                    >
                      {COUNTRY_DIAL_CODES.map((c) => (
                        <option key={c.iso} value={c.iso}>
                          {c.iso} ({c.dial}) - {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="905555555"
                      required
                      value={phoneLocal1}
                      onChange={handlePhoneLocal1Change}
                      className="flex-1 min-w-0 p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]"
                    />
                  </div>
                  {formData.phone && (
                    <p className="text-xs text-gray-500 mt-1">
                      Saved as: <span className="font-mono font-bold text-[#2C3E50]">{formData.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 py-1 px-1">
              <input type="checkbox" id="checkT2" checked={hasSecondTenant} onChange={(e) => setHasSecondTenant(e.target.checked)} className="w-5 h-5 cursor-pointer" />
              <label htmlFor="checkT2" className="font-bold cursor-pointer text-[#2C3E50] text-sm sm:text-base">Add 2nd Tenant (เพิ่มผู้เช่าคนที่ 2)</label>
            </div>

            {/* Tenant 2 */}
            {hasSecondTenant && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h3 className="font-bold text-green-800 border-b pb-2 mb-3 text-sm sm:text-base">Tenant 2 (ผู้เช่าร่วม)</h3>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Name (ชื่อ-นามสกุล)</label>
                    <input type="text" name="name_2" autoComplete="off" placeholder="Name - Surname" required={hasSecondTenant} value={formData.name_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
                  </div>

                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Passport / National ID (เลขพาสปอร์ต / บัตรประชาชน)</label>
                    <input type="text" name="document_no_2" autoComplete="off" data-lpignore="true" placeholder="e.g. AA1234567 or 1100100123456" required={hasSecondTenant} value={formData.document_no_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Gender (เพศ)</label>
                      <select name="gender_2" autoComplete="off" required={hasSecondTenant} value={formData.gender_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400 bg-white cursor-pointer">
                        <option value="" disabled>Select Gender</option>
                        <option value="Male">Male (ชาย)</option>
                        <option value="Female">Female (หญิง)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Nationality (สัญชาติ)</label>
                      <input type="text" name="nationality_2" autoComplete="off" placeholder="Nationality" required={hasSecondTenant} value={formData.nationality_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Date of Birth (วันเกิด)</label>
                    <div className="w-full">
                      <DatePicker 
                        selected={parseDMYToDate(formData.date_of_birth_2)} 
                        onChange={(date) => handleDobChange(date, true)} 
                        dateFormat="dd MMMM yyyy"
                        placeholderText="DD Month YYYY"
                        autoComplete="off"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        yearDropdownItemNumber={100}
                        scrollableYearDropdown
                        maxDate={new Date()}
                        className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400 bg-white cursor-pointer"
                        wrapperClassName="w-full"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">
                      Phone Number (เบอร์โทรศัพท์)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={phoneIso2}
                        onChange={handlePhoneIso2Change}
                        autoComplete="off"
                        className="w-[140px] sm:w-[165px] shrink-0 p-2 text-xs sm:text-sm border rounded focus:ring-2 focus:ring-green-400 bg-white cursor-pointer font-medium"
                      >
                        {COUNTRY_DIAL_CODES.map((c) => (
                          <option key={c.iso} value={c.iso}>
                            {c.iso} ({c.dial}) - {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="905555555"
                        required={hasSecondTenant}
                        value={phoneLocal2}
                        onChange={handlePhoneLocal2Change}
                        className="flex-1 min-w-0 p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400"
                      />
                    </div>
                    {formData.phone_2 && (
                      <p className="text-xs text-gray-500 mt-1">
                        Saved as: <span className="font-mono font-bold text-green-800">{formData.phone_2}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Lease Details */}
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg">
              <h3 className="font-bold border-b pb-2 mb-3 text-[#2C3E50] text-sm sm:text-base">Lease Details (ข้อมูลสัญญาเช่า)</h3>
              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Lease Start Date (วันเริ่มสัญญา)</label>
                  <div className="w-full">
                    <DatePicker 
                      selected={parseDMYToDate(formData.lease_start)} 
                      onChange={handleDateChange} 
                      dateFormat="dd MMMM yyyy"
                      placeholderText="DD Month YYYY"
                      autoComplete="off"
                      minDate={new Date()}
                      className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer"
                      wrapperClassName="w-full"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Lease Duration (ระยะเวลาเช่า)</label>
                  <select name="duration" autoComplete="off" required value={duration} onChange={handleChange} className="p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#92B0C3] bg-white w-full cursor-pointer">
                    <option value="" disabled>Select Duration</option>
                    <option value="1">1 Month (1 เดือน)</option>
                    <option value="6">6 Months (6 เดือน)</option>
                    <option value="12">1 Year (1 ปี)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Lease End Date (วันหมดสัญญา)</label>
                  <input type="text" name="lease_end" readOnly value={formData.lease_end} className="p-2 text-sm sm:text-base border rounded bg-gray-100 text-gray-500 w-full cursor-not-allowed" />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-2 sm:mt-4">
              <button type="button" onClick={() => navigate(-1)} className="w-full sm:flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg shadow text-sm sm:text-base">Back</button>
              <button type="button" onClick={handleNext} className="w-full sm:flex-1 bg-[#8FAFC1] hover:bg-[#7fa1b5] text-white font-bold py-3 rounded-lg shadow text-sm sm:text-base">Next</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default GuestForm;