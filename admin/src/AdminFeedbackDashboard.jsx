import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

function AdminFeedbackDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [activeTab, setActiveTab] = useState(location.state?.initialTab === 'repair' ? 'repair' : 'sentiment');

  const [allFeedbacks, setAllFeedbacks] = useState([]);
  const [filterMonth, setFilterMonth] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  
  const [analyzedFeedbacks, setAnalyzedFeedbacks] = useState([]); 
  const [selectedSlice, setSelectedSlice] = useState(null); 

  const [sentimentChartData, setSentimentChartData] = useState(null);
  const [sentimentMetrics, setSentimentMetrics] = useState({ total: 0, top: '-' });

  const [repairChartData, setRepairChartData] = useState(null);
  const [repairMetrics, setRepairMetrics] = useState({
    total: 0,
    majorLong: 0,
    majorQuick: 0,
    minorLong: 0,
    minorQuick: 0
  });

  const SENTIMENT_COLORS = {
    'Positive': '#2ECC71',
    'Negative': '#E74C3C',
    'Neutral': '#95A5A6'
  };

  const REPAIR_COLORS = {
    'Major / Long-Term': '#E74C3C',
    'Major / Quick Fix': '#E67E22',
    'Minor / Long-Term': '#9B59B6',
    'Minor / Quick Fix': '#F1C40F'
  };

  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        const response = await axios.get('https://eightmansions-backend-1.onrender.com/api/feedbacks/');
        setAllFeedbacks(response.data);
        if (response.data.length === 0) setIsAnalyzing(false);
      } catch (error) {
        console.error("Fetch Error:", error);
        setIsAnalyzing(false);
      }
    };
    fetchFeedbacks();
  }, []);

  useEffect(() => {
    const analyzeData = async () => {
      if (allFeedbacks.length === 0) return;
      setIsAnalyzing(true);
      setSelectedSlice(null); 

      const filtered = allFeedbacks.filter(fb => {
        if (!filterMonth) return true;
        const fbDate = new Date(fb.created_at);
        return `${fbDate.getFullYear()}-${String(fbDate.getMonth() + 1).padStart(2, '0')}` === filterMonth;
      });

      if (filtered.length === 0) {
        setSentimentChartData(null);
        setRepairChartData(null);
        setAnalyzedFeedbacks([]);
        setSentimentMetrics({ total: 0, top: '-' });
        setRepairMetrics({ total: 0, majorLong: 0, majorQuick: 0, minorLong: 0, minorQuick: 0 });
        setIsAnalyzing(false);
        return;
      }

      let sCounts = { Positive: 0, Negative: 0, Neutral: 0 };
      let rCounts = {
        'Major / Long-Term': 0,
        'Major / Quick Fix': 0,
        'Minor / Long-Term': 0,
        'Minor / Quick Fix': 0
      };
      let tempAnalyzed = []; 

      try {
        const analysisPromises = filtered.map(fb =>
          axios.post('https://eightmansions-backend-1.onrender.com/api/sentiment/', { text: fb.comment })
        );
        const results = await Promise.all(analysisPromises);
        
        results.forEach((res, index) => {
          const sentimentLabel = res.data.sentiment_label || 'Neutral';
          const isRepair = Boolean(res.data.is_repair);
          const repairLevel = res.data.repair_level || 'None';

          if (isRepair && rCounts[repairLevel] !== undefined) {
            rCounts[repairLevel]++;
          } else if (!isRepair) {
            if (sCounts[sentimentLabel] !== undefined) {
              sCounts[sentimentLabel]++;
            } else {
              sCounts.Neutral++;
            }
          }

          tempAnalyzed.push({ 
            ...filtered[index], 
            sentimentCategory: sentimentLabel,
            isRepair,
            repairCategory: isRepair ? repairLevel : null
          }); 
        });

        // 1. กราฟ Sentiment (เฉพาะที่ไม่ใช่ Repair)
        const sLabels = [];
        const sValues = [];
        const sColors = [];
        ['Positive', 'Negative', 'Neutral'].forEach(key => {
          if (sCounts[key] > 0) {
            sLabels.push(key);
            sValues.push(sCounts[key]);
            sColors.push(SENTIMENT_COLORS[key]);
          }
        });

        const totalSentiment = sCounts.Positive + sCounts.Negative + sCounts.Neutral;
        setSentimentChartData(sValues.length > 0 ? {
          labels: sLabels,
          datasets: [{
            data: sValues,
            backgroundColor: sColors,
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 10 
          }],
        } : null);

        const topSentiment = Object.keys(sCounts).reduce((a, b) => sCounts[a] > sCounts[b] ? a : b);
        setSentimentMetrics({
          total: totalSentiment,
          top: sCounts[topSentiment] === 0 ? '-' : topSentiment
        });

        // 2. กราฟ Repair (4 ระดับ)
        const rLabels = [];
        const rValues = [];
        const rColors = [];
        Object.keys(rCounts).forEach(key => {
          if (rCounts[key] > 0) {
            rLabels.push(key);
            rValues.push(rCounts[key]);
            rColors.push(REPAIR_COLORS[key]);
          }
        });

        const totalRepair = Object.values(rCounts).reduce((a, b) => a + b, 0);
        setRepairChartData(rValues.length > 0 ? {
          labels: rLabels,
          datasets: [{
            data: rValues,
            backgroundColor: rColors,
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 10
          }],
        } : null);

        setRepairMetrics({
          total: totalRepair,
          majorLong: rCounts['Major / Long-Term'],
          majorQuick: rCounts['Major / Quick Fix'],
          minorLong: rCounts['Minor / Long-Term'],
          minorQuick: rCounts['Minor / Quick Fix']
        });

        setAnalyzedFeedbacks(tempAnalyzed);

      } catch (error) {
        console.error("Dashboard Analysis Error:", error);
      } finally {
        setIsAnalyzing(false);
      }
    };

    if (allFeedbacks.length > 0) {
      analyzeData();
    }
  }, [allFeedbacks, filterMonth]);

  const generateMonthOptions = () => {
    const options = [];
    let current = new Date(2026, 0); 
    const currentDate = new Date();
    while (current <= currentDate) {
      options.push({ 
        value: `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`, 
        label: `${current.toLocaleString('en-US', { month: 'short' })} ${current.getFullYear()}` 
      });
      current.setMonth(current.getMonth() + 1);
    }
    return options.reverse(); 
  };

  const activeChartData = activeTab === 'sentiment' ? sentimentChartData : repairChartData;
  const activeColors = activeTab === 'sentiment' ? SENTIMENT_COLORS : REPAIR_COLORS;

  const handleChartClick = (event, elements) => {
    if (elements.length > 0 && activeChartData) {
      const index = elements[0].index;
      setSelectedSlice(activeChartData.labels[index]);
    }
  };

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setSelectedSlice(null);
  };

  const drilldownItems = analyzedFeedbacks.filter(fb => {
    if (!selectedSlice) return false;
    return activeTab === 'sentiment'
      ? (!fb.isRepair && fb.sentimentCategory === selectedSlice)
      : (fb.isRepair && fb.repairCategory === selectedSlice);
  });

  return (
    <div className="flex flex-col min-h-screen bg-[#EAEAEA] font-sans">
      
      <nav className="sticky top-0 z-50 w-full bg-[#8FAFC1] shadow-md">
        <div className="flex items-center justify-between min-h-[60px] flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-3 sm:gap-6 pl-3 sm:pl-8 py-2 font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] overflow-x-auto whitespace-nowrap">
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/admin')}>Home</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/data')}>Data</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white" onClick={() => navigate('/admin/payment')}>Payment</span>
            <span className="cursor-pointer px-1 sm:px-2 hover:text-white text-white" onClick={() => navigate('/admin/feedback')}>Feedback</span>
          </div>
          <div className="flex items-center ml-auto">
            <span onClick={() => navigate('/')} className="mr-3 sm:mr-8 cursor-pointer font-bold text-[#1A1A1A] text-[13px] sm:text-[16px] whitespace-nowrap hover:text-red-700">Logout</span>
            <div className="bg-black min-h-[60px] px-3 sm:px-6 flex items-center justify-center">
              <img src="/logo.png" alt="Logo" className="h-[25px] sm:h-[40px]" />
            </div>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex flex-col items-center p-4 sm:p-8">
        <div className="bg-white p-6 sm:p-10 rounded-2xl shadow-xl w-full max-w-6xl">
          
          <div className="flex flex-wrap gap-3 mb-6">
            <button
              onClick={() => handleTabSwitch('sentiment')}
              className={`px-6 py-2.5 rounded-xl font-extrabold text-sm sm:text-base transition-all ${
                activeTab === 'sentiment'
                  ? 'bg-[#2C3E50] text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Sentiment Overview
            </button>
            <button
              onClick={() => handleTabSwitch('repair')}
              className={`px-6 py-2.5 rounded-xl font-extrabold text-sm sm:text-base transition-all ${
                activeTab === 'repair'
                  ? 'bg-[#D35400] text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Repair Overview
            </button>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-center mb-6 border-b pb-4 gap-4">
             <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A1A]">
               {activeTab === 'sentiment' ? 'Sentiment Overview' : 'Repair & Maintenance Overview'}
             </h2>
             
             <div className="flex items-center gap-4">
                <div className="flex items-center bg-gray-50 border border-gray-300 rounded-lg p-1 shadow-sm">
                  <span className="text-sm font-bold text-gray-600 px-3">Filter:</span>
                  <select 
                    value={filterMonth} 
                    onChange={(e) => setFilterMonth(e.target.value)} 
                    className="p-2 bg-transparent text-gray-800 font-bold outline-none cursor-pointer"
                  >
                    <option value="">-- All-Time --</option>
                    {generateMonthOptions().map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <button onClick={() => navigate('/admin/feedback')} className="text-gray-500 hover:text-white hover:bg-[#8FAFC1] font-bold px-4 py-2 bg-gray-100 rounded-lg transition-colors">
                  Back
                </button>
             </div>
          </div>
          
          <p className="text-gray-500 mb-8 font-medium text-center md:text-left">
            {filterMonth ? `Data for ${filterMonth}` : 'All-time Data'} (
            {activeTab === 'sentiment' ? `${sentimentMetrics.total} Feedbacks` : `${repairMetrics.total} Repair Cases`})
          </p>

          {isAnalyzing ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 border-4 border-[#8FAFC1] border-t-black rounded-full animate-spin mb-4"></div>
              <p className="text-gray-600 font-bold animate-pulse text-lg">AI is analyzing {filterMonth ? 'filtered' : 'all'} data...</p>
            </div>
          ) : activeChartData ? (
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-start">
              
              {/* คอลัมน์ซ้าย: Pie Chart */}
              <div className="flex flex-col items-center justify-center w-full">
                <span className="bg-[#EAEAEA] text-[#2C3E50] font-bold text-xs sm:text-sm px-4 py-1.5 rounded-full mb-6 shadow-sm animate-pulse border border-gray-300">
                  👆 Click on chart slices to see details
                </span>

                <div className="relative w-full flex justify-center items-center h-[280px] sm:h-[350px]">
                  <Pie 
                    data={activeChartData} 
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      onClick: handleChartClick, 
                      plugins: {
                        legend: { position: 'bottom', labels: { font: { size: 13, weight: 'bold' }, padding: 16 } },
                        tooltip: { 
                          titleFont: { size: 15 }, 
                          bodyFont: { size: 13 },
                          callbacks: { 
                            label: function(context) {
                              let label = context.label || '';
                              let value = context.parsed || 0;
                              let total = context.dataset.data.reduce((a, b) => a + b, 0);
                              let percentage = Math.round((value / total) * 100) + '%';
                              return ` ${label}: ${value} cases (${percentage})`;
                            }
                          }
                        },
                      }
                    }} 
                  />
                </div>
              </div>

              {/* คอลัมน์ขวา: Summary Cards & Drill-down List */}
              <div className="flex flex-col gap-6">
                
                {activeTab === 'sentiment' ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-gray-500 font-bold text-sm">Most Sentiment</span>
                      <span className="text-2xl font-extrabold mt-1" style={{ color: SENTIMENT_COLORS[sentimentMetrics.top] || '#1A1A1A' }}>
                        {sentimentMetrics.top}
                      </span>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-blue-600 font-bold text-sm">Total Feedbacks</span>
                      <span className="text-2xl font-extrabold mt-1 text-blue-700">
                        {sentimentMetrics.total} Cases
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-red-50 border border-red-200 p-3 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-red-600 font-bold text-xs">Major / Long-Term</span>
                      <span className="text-xl font-extrabold mt-1 text-red-700">{repairMetrics.majorLong} Cases</span>
                    </div>
                    <div className="bg-orange-50 border border-orange-200 p-3 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-orange-600 font-bold text-xs">Major / Quick Fix</span>
                      <span className="text-xl font-extrabold mt-1 text-orange-700">{repairMetrics.majorQuick} Cases</span>
                    </div>
                    <div className="bg-purple-50 border border-purple-200 p-3 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-purple-600 font-bold text-xs">Minor / Long-Term</span>
                      <span className="text-xl font-extrabold mt-1 text-purple-700">{repairMetrics.minorLong} Cases</span>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl shadow-sm flex flex-col justify-center items-center">
                      <span className="text-amber-700 font-bold text-xs">Minor / Quick Fix</span>
                      <span className="text-xl font-extrabold mt-1 text-amber-800">{repairMetrics.minorQuick} Cases</span>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-gray-200 rounded-xl shadow-inner p-4 h-[250px] overflow-y-auto relative">
                  {!selectedSlice ? (
                    <div className="flex h-full items-center justify-center text-gray-400 font-bold text-center">
                      Select a slice on the pie chart <br/> to view detailed {activeTab === 'sentiment' ? 'feedbacks' : 'repair requests'}.
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center mb-3 sticky top-0 bg-white pb-2 border-b">
                        <h3 className="font-bold text-lg" style={{ color: activeColors[selectedSlice] }}>
                          {selectedSlice}
                        </h3>
                        <button onClick={() => setSelectedSlice(null)} className="text-gray-400 hover:text-gray-700 text-sm font-bold bg-gray-100 px-2 py-1 rounded">
                          Clear
                        </button>
                      </div>
                      
                      <div className="flex flex-col gap-3">
                        {drilldownItems.map((fb, idx) => (
                          <div key={idx} className="p-3 bg-gray-50 rounded-lg border border-gray-100 text-sm">
                            <div className="font-bold text-gray-800 mb-1 flex justify-between items-center">
                              <span>Room: {fb.room || 'N/A'}</span>
                              <span className="text-xs text-gray-400">
                                {new Date(fb.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
                              </span>
                            </div>
                            <p className="text-gray-600 italic">"{fb.comment}"</p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <p className="text-gray-400 py-20 font-bold text-xl text-center">
              {activeTab === 'sentiment' ? 'No sentiment data for this month.' : 'No repair requests for this month.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminFeedbackDashboard;