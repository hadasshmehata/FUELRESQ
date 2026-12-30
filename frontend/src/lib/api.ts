const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000';

export async function askAiSupport(message: string, language: string): Promise<{ reply: string; source: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/ai/support`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, language }),
    });
    if (res.ok) return await res.json();
  } catch {
    // Graceful offline/prototype fallback when FastAPI server is not running
  }

  const lower = message.toLowerCase();
  if (language === 'hi') {
    return {
      reply:
        'FUELRESQ AI सहायता: आप होम से फ्यूल असिस्ट (पेट्रोल/डीज़ल) या रोडसाइड सहायता चुन सकते हैं। आपातकाल में कृपया 112 डायल करें। (सिम्युलेटेड)',
      source: 'client_fallback',
    };
  }
  if (language === 'te') {
    return {
      reply:
        'FUELRESQ AI సహాయం: హోమ్ నుండి ఫ్యూయల్ అసిస్ట్ (పెట్రోల్/డీజిల్) లేదా రోడ్‌సైడ్ సహాయాన్ని ఎంచుకోండి. అత్యవసరానికి 112 కాల్ చేయండి. (సిమ్యులేటెడ్)',
      source: 'client_fallback',
    };
  }
  if (lower.includes('sos') || lower.includes('safe') || lower.includes('danger')) {
    return {
      reply:
        'For immediate danger, dial 112 (India official emergency). Open FUELRESQ SAFE to alert trusted contacts and share your journey.',
      source: 'client_fallback',
    };
  }
  if (lower.includes('pay') || lower.includes('upi') || lower.includes('card')) {
    return {
      reply:
        'All payments (UPI, Card, Pay on Arrival) are SIMULATED in this prototype. No real money is charged.',
      source: 'client_fallback',
    };
  }
  if (lower.includes('fuel') || lower.includes('petrol') || lower.includes('diesel')) {
    return {
      reply:
        'Open Fuel Assist, select Petrol or Diesel, pick 5 L (recommended to reach the nearest station), and confirm your simulated provider.',
      source: 'client_fallback',
    };
  }
  return {
    reply:
      'FUELRESQ AI Support: Choose Fuel Assist or Roadside Assistance from Home, or open FUELRESQ SAFE for trusted-contact alerts.',
    source: 'client_fallback',
  };
}
