import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

function GuestForm() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const ocrData = location.state?.ocrData || null;
  const initialHasSecondTenant = location.state?.hasSecondTenant || false;

  const [hasSecondTenant, setHasSecondTenant] = useState(initialHasSecondTenant);
  const [duration, setDuration] = useState('');
  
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
      setFormData(prev => ({
        ...prev,
        name: ocrData.tenant1?.name || '',
        nationality: ocrData.tenant1?.nationality || '',
        date_of_birth: formatDateToDMY(parseDMYToDate(ocrData.tenant1?.date_of_birth)),
        document_no: ocrData.tenant1?.document_no || '',
        gender: ocrData.tenant1?.gender || '',
        name_2: ocrData.tenant2?.name || '',
        nationality_2: ocrData.tenant2?.nationality || '',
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

  const handleNext = (e) => {
    e.preventDefault();
    navigate('/recommend-room', { state: { formData, duration, hasSecondTenant } });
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
          <form onSubmit={handleNext} className="flex flex-col gap-4 sm:gap-5">
            
            {/* Tenant 1 */}
            <div className="p-4 bg-gray-50 border rounded-lg">
              <h3 className="font-bold border-b pb-2 mb-3 text-[#2C3E50] text-sm sm:text-base">Tenant 1 (ผู้เช่าหลัก)</h3>
              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Name (ชื่อ-นามสกุล)</label>
                  <input type="text" name="name" placeholder="Name - Surname" required value={formData.name} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
                </div>

                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Passport / ID Card No. (เลขพาสปอร์ต / บัตรประชาชน)</label>
                  <input type="text" name="document_no" placeholder="e.g. AA1234567 or 1100100123456" required value={formData.document_no} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Gender (เพศ)</label>
                    <select name="gender" required value={formData.gender} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer">
                      <option value="" disabled>Select Gender</option>
                      <option value="Male">Male (ชาย)</option>
                      <option value="Female">Female (หญิง)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Nationality (สัญชาติ)</label>
                    <input type="text" name="nationality" placeholder="Nationality" required value={formData.nationality} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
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
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Phone Number (เบอร์โทรศัพท์)</label>
                  <input type="tel" name="phone" placeholder="e.g. 081-234-5678 or +66 81 234 5678" required value={formData.phone} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1]" />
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
                    <input type="text" name="name_2" placeholder="Name - Surname" required={hasSecondTenant} value={formData.name_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
                  </div>

                  <div>
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Passport / ID Card No. (เลขพาสปอร์ต / บัตรประชาชน)</label>
                    <input type="text" name="document_no_2" placeholder="e.g. AA1234567 or 1100100123456" required={hasSecondTenant} value={formData.document_no_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Gender (เพศ)</label>
                      <select name="gender_2" required={hasSecondTenant} value={formData.gender_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400 bg-white cursor-pointer">
                        <option value="" disabled>Select Gender</option>
                        <option value="Male">Male (ชาย)</option>
                        <option value="Female">Female (หญิง)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Nationality (สัญชาติ)</label>
                      <input type="text" name="nationality_2" placeholder="Nationality" required={hasSecondTenant} value={formData.nationality_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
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
                    <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Phone Number (เบอร์โทรศัพท์)</label>
                    <input type="tel" name="phone_2" placeholder="e.g. 081-234-5678 or +66 81 234 5678" required={hasSecondTenant} value={formData.phone_2} onChange={handleChange} className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-green-400" />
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
                      minDate={new Date()}
                      className="w-full p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#8FAFC1] bg-white cursor-pointer"
                      wrapperClassName="w-full"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1 text-xs sm:text-sm">Lease Duration (ระยะเวลาเช่า)</label>
                  <select name="duration" required value={duration} onChange={handleChange} className="p-2 text-sm sm:text-base border rounded focus:ring-2 focus:ring-[#92B0C3] bg-white w-full cursor-pointer">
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
              <button type="submit" className="w-full sm:flex-1 bg-[#8FAFC1] hover:bg-[#7fa1b5] text-white font-bold py-3 rounded-lg shadow text-sm sm:text-base">Next</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default GuestForm;