import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { describe, it, expect, beforeEach } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { AppRoutes } from '../App';

function renderRoute(initialPath = '/') {
  render(
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProvider>
    </MotionConfig>
  );
  fireEvent.click(screen.getByRole('button', { name: /Enter Prototype/i }));
}

describe('FUELRESQ Page-by-Page Router & Module Suite', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('1. Homepage displays only clean entry points and navigates to Fuel Assist and back', () => {
    renderRoute('/');
    expect(screen.getByText(/Request Fuel Assist/i)).toBeInTheDocument();
    expect(screen.getByText(/Roadside Assistance/i)).toBeInTheDocument();
    expect(screen.getByText(/FUELRESQ SAFE/i)).toBeInTheDocument();
    expect(screen.getByText(/Supplier Portal/i)).toBeInTheDocument();
    expect(screen.getByText(/Partner App/i)).toBeInTheDocument();
    expect(screen.getByText(/Admin Access/i)).toBeInTheDocument();

    // Should NOT show supplier/admin dashboards on homepage
    expect(screen.queryByText(/AI Fuel & Roadside Demand Prediction/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(/Request Fuel Assist/i));
    expect(screen.getByRole('heading', { name: /FUELRESQ Fuel Assist/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Back to Home/i }));
    expect(screen.getByText(/Customer Mobility & Safety Services/i)).toBeInTheDocument();
  });

  it('2. FUELRESQ SAFE dedicated layout & nested pages work (SOS, contacts, sharing, incidents, Hindi)', async () => {
    renderRoute('/safe');

    // SOS confirmation
    fireEvent.click(screen.getByRole('button', { name: /TRIGGER SOS/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Simulated SOS/i }));
    expect((await screen.findAllByText(/SOS Alert Logged \(Simulated\)/i)).length).toBeGreaterThan(0);

    // Navigate to nested Contacts page
    fireEvent.click(screen.getByRole('link', { name: /Trusted Contacts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Contact/i }));
    fireEvent.change(screen.getByPlaceholderText(/Priya Rao/i), { target: { value: 'Kiran Rao' } });
    fireEvent.change(screen.getByPlaceholderText(/\+91 98480 11223/i), {
      target: { value: '+91 90000 11111' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Contact/i }));
    expect(await screen.findByText('Kiran Rao')).toBeInTheDocument();

    // Navigate to Incidents page and test Hindi + Telugu
    fireEvent.click(screen.getByRole('link', { name: /Incident Report/i }));
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(screen.getByText(/सुरक्षा घटना की रिपोर्ट करें/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'te' } });
    expect(screen.getByText(/భద్రతా సంఘటన నివేదించండి/i)).toBeInTheDocument();
  });

  it('3. Direct URL access to /supplier/history redirects to /supplier/login and returns after auth', async () => {
    renderRoute('/supplier/history');

    // Redirected to login; customer@ blocked
    fireEvent.change(screen.getByPlaceholderText(/bunk@demo.test/i), {
      target: { value: 'customer@demo.test' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••/i), { target: { value: 'secret12' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(screen.getByText(/Access Denied: Customer accounts/i)).toBeInTheDocument();

    // Demo login redirects back to /supplier/history
    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Credentials/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => expect(screen.getByText(/FR-02 Non-PII Summary/i)).toBeInTheDocument());
  });

  it('4. Partner App direct URL redirects to /partner/login, then allows job progression & nested pages', async () => {
    renderRoute('/partner');
    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Credentials/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Accept Job/i })).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Accept Job/i }));
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    await screen.findByText(/Status: en_route/i);
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    await screen.findByText(/Status: arrived/i);
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    expect(await screen.findByText(/Job Completed \(Simulated\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Service History/i }));
    expect(screen.getByText(/FRQ-DEMO-8421/i)).toBeInTheDocument();
  });

  it('5. Admin direct URL redirects to /admin/login, blocks non-admin emails, then nested pages & audit logs work', async () => {
    renderRoute('/admin/audit');
    fireEvent.change(screen.getByPlaceholderText(/admin@demo.test/i), {
      target: { value: 'random@attacker.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••/i), { target: { value: 'secret12' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(screen.getByText(/Access Denied/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Credentials/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => expect(screen.getByPlaceholderText(/Filter audit logs/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('link', { name: /Requests/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /Release Stuck/i })[0]);

    fireEvent.click(screen.getByRole('link', { name: /Audit Logs/i }));
    expect(await screen.findByText(/release FRQ-DEMO-8421/i)).toBeInTheDocument();
  });

  it('6. Unknown routes show 404 page with Return to Homepage', () => {
    renderRoute('/unknown-route-xyz');
    expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Return to Homepage/i }));
    expect(screen.getByText(/Customer Mobility & Safety Services/i)).toBeInTheDocument();
  });

  it('7. Offline fuel submit saves draft without dispatching and Customer /login supports demo & reset', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    renderRoute('/fuel');
    fireEvent.click(screen.getByRole('button', { name: /Submit Simulated Fuel Request/i }));
    expect(screen.getByText(/Saved Offline — Not Dispatched/i)).toBeInTheDocument();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    cleanup();
    renderRoute('/login');
    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Customer/i }));
    fireEvent.click(screen.getByRole('button', { name: /Forgot Password\?/i }));
    expect(screen.getByText(/password reset link simulated/i)).toBeInTheDocument();
  });

  it('8. Simulated payment option selection and AI Support Assistant work end-to-end', async () => {
    renderRoute('/fuel');
    fireEvent.click(await screen.findByText(/Card \*\*\*\* 4821 \(Simulated\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Submit Simulated Fuel Request/i }));
    await waitFor(() => expect(screen.getByText(/CARD \(Simulated\)/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Open AI Support/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ask in English or Hindi/i), {
      target: { value: 'How do I pay?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send AI message/i }));
    await waitFor(() =>
      expect(screen.getByText(/All payments \(UPI, Card, Pay on Arrival\) are SIMULATED/i)).toBeInTheDocument()
    );
  });

  it('9. COD payment starts as Payment Pending on TrackPage and Partner confirms COD receipt after completion', async () => {
    renderRoute('/track');
    fireEvent.click(screen.getByRole('button', { name: /Simulated Checkout/i }));
    fireEvent.click(screen.getByRole('button', { name: /^COD$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm COD Selection/i }));
    expect(await screen.findByText(/Cash on Delivery — Payment Pending/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Done$/i }));
    expect(screen.getByText(/COD Pending: COD-PENDING-/i)).toBeInTheDocument();

    cleanup();
    renderRoute('/partner');
    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Credentials/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Accept Job/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Accept Job/i }));
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    await screen.findByText(/Status: en_route/i);
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    await screen.findByText(/Status: arrived/i);
    fireEvent.click(screen.getByRole('button', { name: /Advance Status/i }));
    await screen.findByText(/Job Completed \(Simulated\)/i);
    fireEvent.click(screen.getByRole('button', { name: /Confirm COD Receipt/i }));
    expect(await screen.findByText(/COD Paid: DEMO-COD-SIM-/i)).toBeInTheDocument();
  });

  it('10. Profile vehicle edit and set default work cleanly', async () => {
    renderRoute('/profile');
    fireEvent.click(screen.getAllByRole('button', { name: /^Edit$/i })[0]);
    const input = screen.getByPlaceholderText(/e\.g\. TS 09 AB 1234/i);
    fireEvent.change(input, { target: { value: 'TS 09 XY 9999' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Vehicle/i }));
    expect(await screen.findByText(/TS 09 XY 9999/i)).toBeInTheDocument();

    const setDefaultButtons = screen.getAllByRole('button', { name: /Set Default/i });
    fireEvent.click(setDefaultButtons[0]);
    await waitFor(() => expect(screen.getByText(/^Default$/i)).toBeInTheDocument());
  });

  it('11. Quote pricing (base + fee + GST) and selected payment method survive checkout to TrackPage PaymentModal', async () => {
    renderRoute('/fuel');
    fireEvent.click(await screen.findByText(/Card \*\*\*\* 4821 \(Simulated\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Submit Simulated Fuel Request/i }));
    await waitFor(() => expect(screen.getByText(/CARD \(Simulated\)/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Simulated Checkout/i }));
    // 5L Petrol (525) + Delivery Fee (49) + 5% GST (2.45) = 576.45 (no hardcoded 525!)
    expect(screen.getByText(/₹576\.45/)).toBeInTheDocument();
  });

  it('12. SAFE SOS does not falsely claim contacts notified and Journey Share defaults OFF until enabled', async () => {
    renderRoute('/safe');
    fireEvent.click(screen.getByRole('button', { name: /TRIGGER SOS/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Simulated SOS/i }));
    expect(await screen.findByText(/SMS\/Push gateway not connected/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Location & Settings/i }));
    expect(screen.queryByText(/\/safe\/share\//i)).not.toBeInTheDocument();
  });

  it('13. Offline draft deduplication prevents duplicate local drafts for identical requests', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    renderRoute('/fuel');
    const btn = screen.getByRole('button', { name: /Submit Simulated Fuel Request/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    const stored = JSON.parse(localStorage.getItem('fr_offline_drafts') || '[]');
    expect(stored.length).toBe(1);
    expect(stored[0].idempotencyKey).toBeTruthy();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('14. PublicSharePage hides PII and Profile Service History Track button opens selected request', () => {
    renderRoute('/safe/share/00000000-0000-0000-0000-000000000099');
    expect(screen.getByText(/no customer identity, phone number, or private request details are exposed/i)).toBeInTheDocument();
    expect(screen.getByText(/expired, revoked, or unavailable/i)).toBeInTheDocument();

    cleanup();
    renderRoute('/profile');
    fireEvent.click(screen.getAllByRole('button', { name: /^Track$/i })[0]);
    expect(screen.getByText(/FRQ-DEMO-8390/i)).toBeInTheDocument();
    expect(sessionStorage.getItem('fr_selected_request_id')).toBe('FRQ-DEMO-8390');
  });

  it('15. Admin overview renders Simulated Payments & COD Monitoring ledger empty state cleanly', async () => {
    renderRoute('/admin');
    fireEvent.click(screen.getByRole('button', { name: /Use DEMO Credentials/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(await screen.findByText(/Simulated Payments & COD Monitoring/i)).toBeInTheDocument();
    expect(screen.getByText(/No simulated payments recorded yet/i)).toBeInTheDocument();
  });
});
