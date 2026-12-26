import { useState } from 'react';
import { Bell, Building2, Clock, Save, Shield, User } from 'lucide-react';
import { Button, Card, CardHeader, Input, PageHeader, Tabs, useToast } from '@/components';
import { useAuth } from '@/context/AuthContext';

export function SettingsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [tab, setTab] = useState('profile');

  const [schoolName, setSchoolName] = useState('FirstGear Driving School, Pune');
  const [schoolPhone, setSchoolPhone] = useState('+91 20 2544 8810');
  const [openTime, setOpenTime] = useState('06:00');
  const [closeTime, setCloseTime] = useState('20:00');
  const [cancelWindowHours, setCancelWindowHours] = useState('3');

  const [prefs, setPrefs] = useState({
    lessonReminders: true,
    vehicleBreakdown: true,
    paymentReminders: true,
    licenceExpiry: true,
    newBooking: true,
    fraudAlerts: true,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    pushToast({ tone: 'success', title: 'Settings saved', description: 'Workspace preferences updated.' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Preferences"
        subtitle="Manage your profile, operating hours, notification channels, and security."
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profile', icon: <User className="h-3.5 w-3.5" aria-hidden="true" /> },
          ...(user?.role === 'OWNER'
            ? [
                { id: 'school', label: 'School & Hours', icon: <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> },
                { id: 'courses', label: 'Course Rules', icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" /> },
              ]
            : []),
          { id: 'notifications', label: 'Notifications', icon: <Bell className="h-3.5 w-3.5" aria-hidden="true" /> },
          { id: 'security', label: 'Security', icon: <Shield className="h-3.5 w-3.5" aria-hidden="true" /> },
        ]}
      />

      {tab === 'profile' && (
        <Card>
          <CardHeader title="Account Profile" />
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-2xl">
            <Input label="Display name" defaultValue={user?.name ?? ''} />
            <Input label="Email address" type="email" defaultValue={user?.email ?? ''} />
            <Input label="Phone" defaultValue={user?.phone ?? ''} />
            <Input label="Role" value={user?.roleLabel ?? ''} disabled />
            <div className="sm:col-span-2">
              <Button type="submit" leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'school' && (
        <Card>
          <CardHeader title="School Details & Operating Hours" subtitle="Timezone: Asia/Kolkata (IST)" />
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-2xl">
            <Input label="School name" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
            <Input label="Support phone" value={schoolPhone} onChange={(e) => setSchoolPhone(e.target.value)} />
            <Input label="Opening time" type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            <Input label="Closing time" type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            <div className="sm:col-span-2">
              <Button type="submit" leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}>
                Save School Hours
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'courses' && (
        <Card>
          <CardHeader title="Course & Credit Rules" />
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-2xl">
            <Input
              label="Free cancellation notice (hours)"
              type="number"
              value={cancelWindowHours}
              onChange={(e) => setCancelWindowHours(e.target.value)}
              helperText="Cancellations inside this window forfeit 1 reserved credit."
            />
            <Input label="Extra practical lesson rate (₹)" type="number" defaultValue="450" />
            <div className="sm:col-span-2">
              <Button type="submit" leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}>
                Save Course Rules
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'notifications' && (
        <Card>
          <CardHeader title="Notification Preferences" subtitle="Configure in-app and reminder triggers" />
          <form onSubmit={handleSave} className="space-y-3 max-w-xl">
            {(
              [
                ['lessonReminders', 'Lesson reminders (24h prior)'],
                ['vehicleBreakdown', 'Vehicle breakdown & replacement alerts'],
                ['paymentReminders', 'Pending fee & installment reminders'],
                ['licenceExpiry', 'Licence expiry alerts (30d, 15d, 7d, 1d)'],
                ['newBooking', 'New booking & reschedule updates'],
                ['fraudAlerts', 'Rule-based fraud & anomaly alerts'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-panel border border-line bg-brand-cream-soft/60 px-4 py-3 text-sm cursor-pointer"
              >
                <span className="font-medium text-ink-primary">{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  className="h-4 w-4 accent-brand-purple"
                />
              </label>
            ))}
            <Button type="submit" leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}>
              Save Preferences
            </Button>
          </form>
        </Card>
      )}

      {tab === 'security' && (
        <Card>
          <CardHeader title="Security & Password" />
          <form onSubmit={handleSave} className="space-y-4 max-w-md">
            <Input label="Current password" type="password" autoComplete="current-password" />
            <Input label="New password" type="password" autoComplete="new-password" />
            <Button type="submit">Update Password</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
