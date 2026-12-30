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
  return {
    reply:
      language === 'hi'
        ? 'FUELRESQ सहायता: ईंधन या रोडसाइड सेवा चुनें। आपात स्थिति में 112 डायल करें।'
        : 'FUELRESQ Support: Choose Fuel Assist or Roadside Assistance from Home. Dial 112 for official emergencies.',
    source: 'client_fallback',
  };
}
