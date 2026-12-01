import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { Pencil, CheckCircle2 } from 'lucide-react';

const CURRENCY_OPTIONS = [
  { label: 'USD ($)', value: 'USD' },
  { label: 'EUR (€)', value: 'EUR' },
  { label: 'GBP (£)', value: 'GBP' },
  { label: 'INR (₹)', value: 'INR' },
  { label: 'CAD ($)', value: 'CAD' }
];

const displayValue = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
};

const formatTime = (time) => {
  if (!time) return '—';
  const [hours, minutes] = String(time).split(':');
  const hour = Number(hours);
  if (Number.isNaN(hour)) return time;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minutes || '00'} ${suffix}`;
};

const formatFbTaxPercent = (value) => {
  if (value === null || value === undefined || value === '') return 'Not set';
  const taxPercent = Number(value);
  if (!Number.isFinite(taxPercent)) return 'Not set';
  return `${taxPercent}%`;
};

const fbTaxFormValue = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const taxPercent = Number(value);
  return Number.isFinite(taxPercent) ? String(taxPercent) : '';
};

const ReadOnlyField = ({ label, value }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium text-slate-900 break-words whitespace-pre-wrap">{value}</dd>
  </div>
);

export const SettingsPage = () => {
  const { user, hotel, refreshUser } = useAuth();

  const [hotelForm, setHotelForm] = useState({
    name: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    country: 'United States',
    postalCode: '',
    taxNumber: '',
    fbTaxPercent: '',
    currency: 'USD',
    timezone: 'UTC',
    checkInTime: '12:00',
    checkOutTime: '11:00',
    allowCustomCheckInTime: false,
    allowCustomCheckOutTime: false,
    cancellationPolicy: '',
    invoicePrefix: 'INV',
    attendanceLocation: { latitude: '', longitude: '' }
  });

  const [hotelBaseline, setHotelBaseline] = useState(hotelForm);

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    currentPassword: '',
    newPassword: ''
  });

  const [profileBaseline, setProfileBaseline] = useState({
    name: '',
    phone: ''
  });

  const [showHotelEdit, setShowHotelEdit] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (hotel) {
      const nextHotelForm = {
        name: hotel.name || '',
        phone: hotel.phone || '',
        address: hotel.address || '',
        city: hotel.city || '',
        state: hotel.state || '',
        country: hotel.country || 'United States',
        postalCode: hotel.postalCode || '',
        taxNumber: hotel.taxNumber || '',
        fbTaxPercent: fbTaxFormValue(hotel.fbTaxPercent),
        currency: hotel.currency || 'USD',
        timezone: hotel.timezone || 'UTC',
        checkInTime: hotel.checkInTime || '12:00',
        checkOutTime: hotel.checkOutTime || '11:00',
        allowCustomCheckInTime: Boolean(hotel.allowCustomCheckInTime),
        allowCustomCheckOutTime: Boolean(hotel.allowCustomCheckOutTime),
        cancellationPolicy: hotel.cancellationPolicy || '',
        invoicePrefix: hotel.invoicePrefix || 'INV',
        attendanceLocation: {
          latitude: hotel.attendanceLocation?.latitude ?? '',
          longitude: hotel.attendanceLocation?.longitude ?? ''
        }
      };
      setHotelForm(nextHotelForm);
      setHotelBaseline(nextHotelForm);
    }
    if (user) {
      const nextProfile = {
        name: user.name || '',
        phone: user.phone || '',
        currentPassword: '',
        newPassword: ''
      };
      setProfileForm(nextProfile);
      setProfileBaseline({ name: nextProfile.name, phone: nextProfile.phone });
    }
  }, [hotel, user]);

  const closeHotelEdit = () => {
    setHotelForm(hotelBaseline);
    setShowHotelEdit(false);
  };

  const closeProfileEdit = () => {
    setProfileForm({
      name: profileBaseline.name,
      phone: profileBaseline.phone,
      currentPassword: '',
      newPassword: ''
    });
    setShowProfileEdit(false);
  };

  const handleUpdateHotel = async (e) => {
    e.preventDefault();
    setError('');

    const latitude = hotelForm.attendanceLocation.latitude;
    const longitude = hotelForm.attendanceLocation.longitude;
    const latitudeChanged = String(latitude) !== String(hotelBaseline.attendanceLocation.latitude);
    const longitudeChanged = String(longitude) !== String(hotelBaseline.attendanceLocation.longitude);
    const locationChanged = latitudeChanged || longitudeChanged;
    const payload = {};

    Object.keys(hotelForm).forEach((field) => {
      if (field === 'attendanceLocation' || field === 'fbTaxPercent') return;
      if (hotelForm[field] !== hotelBaseline[field]) payload[field] = hotelForm[field];
    });
    if (locationChanged) {
      payload.attendanceLocation = {
        latitude,
        longitude
      };
    }

    const latitudeEmpty = latitude === '' || latitude === null || latitude === undefined;
    const longitudeEmpty = longitude === '' || longitude === null || longitude === undefined;
    if (locationChanged && latitudeEmpty !== longitudeEmpty) {
      setError('Enter both hotel latitude and longitude, or leave both coordinates empty.');
      return;
    }

    if (hotelForm.fbTaxPercent === '') {
      payload.fbTaxPercent = null;
    } else {
      const taxPercent = Number(hotelForm.fbTaxPercent);
      if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
        setError('Enter an F&B tax percentage from 0 to 100.');
        return;
      }
      payload.fbTaxPercent = taxPercent;
    }

    setLoading(true);
    try {
      const res = await api.put('/hotels', payload);
      if (res.data.success) {
        const savedHotel = res.data.data || {};
        const nextHotelForm = {
          ...hotelForm,
          fbTaxPercent: fbTaxFormValue(savedHotel.fbTaxPercent),
          name: savedHotel.name ?? hotelForm.name,
          phone: savedHotel.phone ?? hotelForm.phone,
          address: savedHotel.address ?? hotelForm.address,
          city: savedHotel.city ?? hotelForm.city,
          state: savedHotel.state ?? hotelForm.state,
          country: savedHotel.country ?? hotelForm.country,
          postalCode: savedHotel.postalCode ?? hotelForm.postalCode,
          taxNumber: savedHotel.taxNumber ?? hotelForm.taxNumber,
          currency: savedHotel.currency ?? hotelForm.currency,
          timezone: savedHotel.timezone ?? hotelForm.timezone,
          checkInTime: savedHotel.checkInTime ?? hotelForm.checkInTime,
          checkOutTime: savedHotel.checkOutTime ?? hotelForm.checkOutTime,
          allowCustomCheckInTime: Boolean(savedHotel.allowCustomCheckInTime ?? hotelForm.allowCustomCheckInTime),
          allowCustomCheckOutTime: Boolean(savedHotel.allowCustomCheckOutTime ?? hotelForm.allowCustomCheckOutTime),
          cancellationPolicy: savedHotel.cancellationPolicy ?? hotelForm.cancellationPolicy,
          invoicePrefix: savedHotel.invoicePrefix ?? hotelForm.invoicePrefix,
          attendanceLocation: {
            latitude: savedHotel.attendanceLocation?.latitude ?? hotelForm.attendanceLocation.latitude,
            longitude: savedHotel.attendanceLocation?.longitude ?? hotelForm.attendanceLocation.longitude
          }
        };
        setHotelForm(nextHotelForm);
        setHotelBaseline(nextHotelForm);
        setMessage('Hotel property configuration saved successfully.');
        setShowHotelEdit(false);
        await refreshUser();
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update hotel settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.put('/auth/profile', profileForm);
      if (res.data.success) {
        setMessage('Your personal user profile updated successfully.');
        setProfileForm({ ...profileForm, currentPassword: '', newPassword: '' });
        setShowProfileEdit(false);
        refreshUser();
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user profile.');
    } finally {
      setLoading(false);
    }
  };

  const currencyLabel =
    CURRENCY_OPTIONS.find((option) => option.value === hotelForm.currency)?.label || hotelForm.currency;

  return (
    <div className="w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Organization & Profile Settings</h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage hospitality operational policies, tax registration numbers, invoice formats, and account credentials
        </p>
      </div>

      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.9fr)]">
        {/* Hotel Settings — left */}
        {user?.role === 'hotel_admin' && (
          <Card
            title="Hotel Profile & Operational Policies"
            action={
              <Button size="sm" variant="outline" icon={Pencil} onClick={() => setShowHotelEdit(true)}>
                Edit
              </Button>
            }
          >
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              <ReadOnlyField label="Hotel / Resort Name" value={displayValue(hotelForm.name)} />
              <ReadOnlyField label="Public Phone Contact" value={displayValue(hotelForm.phone)} />
              <ReadOnlyField label="Street Address" value={displayValue(hotelForm.address)} />
              <ReadOnlyField label="City" value={displayValue(hotelForm.city)} />
              <ReadOnlyField label="State / Province" value={displayValue(hotelForm.state)} />
              <ReadOnlyField label="Country" value={displayValue(hotelForm.country)} />
              <ReadOnlyField label="Postal Code" value={displayValue(hotelForm.postalCode)} />
              <ReadOnlyField label="Tax Registration Number" value={displayValue(hotelForm.taxNumber)} />
              <ReadOnlyField label="F&B Tax" value={formatFbTaxPercent(hotelForm.fbTaxPercent)} />
              <ReadOnlyField label="Invoice Number Prefix" value={displayValue(hotelForm.invoicePrefix)} />
              <ReadOnlyField label="Base Currency" value={displayValue(currencyLabel)} />
              <ReadOnlyField label="Standard Check-In Time" value={formatTime(hotelForm.checkInTime)} />
              <ReadOnlyField label="Standard Check-Out Time" value={formatTime(hotelForm.checkOutTime)} />
              <ReadOnlyField label="Allow Custom Check-In" value={displayValue(hotelForm.allowCustomCheckInTime)} />
              <ReadOnlyField label="Allow Custom Check-Out" value={displayValue(hotelForm.allowCustomCheckOutTime)} />
              <div className="min-w-0 sm:col-span-2 md:col-span-3">
                <ReadOnlyField label="Standard Cancellation Policy" value={displayValue(hotelForm.cancellationPolicy)} />
              </div>
              <ReadOnlyField
                label="Hotel Latitude"
                value={displayValue(hotelForm.attendanceLocation.latitude)}
              />
              <ReadOnlyField
                label="Hotel Longitude"
                value={displayValue(hotelForm.attendanceLocation.longitude)}
              />
            </dl>
          </Card>
        )}

        {/* Personal Account — right */}
        <Card
          title="Personal Account Credentials"
          className={user?.role === 'hotel_admin' ? '' : 'lg:col-span-2'}
          action={
            <Button size="sm" variant="outline" icon={Pencil} onClick={() => setShowProfileEdit(true)}>
              Edit
            </Button>
          }
        >
          <dl className="grid grid-cols-1 gap-4">
            <ReadOnlyField label="Full Name" value={displayValue(profileForm.name)} />
            <ReadOnlyField label="Mobile Number" value={displayValue(profileForm.phone)} />
          </dl>
        </Card>
      </div>

      {/* Edit Hotel Modal */}
      <Modal
        isOpen={showHotelEdit}
        onClose={closeHotelEdit}
        title="Edit Hotel Profile"
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeHotelEdit} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" form="hotel-edit-form" variant="primary" loading={loading}>
              Save Hotel Settings
            </Button>
          </>
        }
      >
        <form id="hotel-edit-form" onSubmit={handleUpdateHotel} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Hotel / Resort Name"
              required
              value={hotelForm.name}
              onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
            />
            <PhoneInput
              label="Public Phone Contact"
              required
              value={hotelForm.phone}
              defaultCountry="IN"
              onChange={(phone) => setHotelForm({ ...hotelForm, phone })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Street Address"
              required
              value={hotelForm.address}
              onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })}
            />
            <Input
              label="City"
              required
              value={hotelForm.city}
              onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Input
              label="State / Province"
              value={hotelForm.state}
              onChange={(e) => setHotelForm({ ...hotelForm, state: e.target.value })}
            />
            <Input
              label="Country"
              value={hotelForm.country}
              onChange={(e) => setHotelForm({ ...hotelForm, country: e.target.value })}
            />
            <Input
              label="Postal Code"
              value={hotelForm.postalCode}
              onChange={(e) => setHotelForm({ ...hotelForm, postalCode: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-3">
            <Input
              label="Tax Registration Number"
              value={hotelForm.taxNumber}
              onChange={(e) => setHotelForm({ ...hotelForm, taxNumber: e.target.value })}
              placeholder="US-TAX-893201"
            />
            <Input
              label="F&B Tax (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              info="Restaurant orders use this percentage. Leave it empty to charge no F&B tax."
              value={hotelForm.fbTaxPercent}
              onChange={(e) => setHotelForm({ ...hotelForm, fbTaxPercent: e.target.value })}
              placeholder="Set by the hotel manager"
            />
            <Input
              label="Invoice Number Prefix"
              value={hotelForm.invoicePrefix}
              onChange={(e) => setHotelForm({ ...hotelForm, invoicePrefix: e.target.value })}
              placeholder="REGAL"
            />
            <Select
              label="Base Currency"
              value={hotelForm.currency}
              onChange={(e) => setHotelForm({ ...hotelForm, currency: e.target.value })}
              options={CURRENCY_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Input
              label="Standard Check-In Time"
              type="time"
              value={hotelForm.checkInTime}
              onChange={(e) => setHotelForm({ ...hotelForm, checkInTime: e.target.value })}
            />
            <Input
              label="Standard Check-Out Time"
              type="time"
              value={hotelForm.checkOutTime}
              onChange={(e) => setHotelForm({ ...hotelForm, checkOutTime: e.target.value })}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-bold text-slate-800">Reservation Time Overrides</h3>
            <p className="mt-1 text-xs text-slate-500">
              Custom times can only be chosen by a Hotel Admin when the corresponding permission is enabled.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hotelForm.allowCustomCheckInTime}
                  onChange={(e) => setHotelForm({ ...hotelForm, allowCustomCheckInTime: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-amber-700"
                />
                Allow custom check-in time
              </label>
              <label className="flex items-start gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hotelForm.allowCustomCheckOutTime}
                  onChange={(e) => setHotelForm({ ...hotelForm, allowCustomCheckOutTime: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-amber-700"
                />
                Allow custom check-out time
              </label>
            </div>
          </div>

          <Input
            label="Standard Cancellation Policy"
            value={hotelForm.cancellationPolicy}
            onChange={(e) => setHotelForm({ ...hotelForm, cancellationPolicy: e.target.value })}
            placeholder="Full refund 24 hours prior to arrival"
          />

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Attendance Location</h3>
              <p className="text-xs text-slate-500 mt-1">
                Employees can check in and out within 50 meters of this location. GPS accuracy must be 25 meters or better.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Hotel Latitude"
                type="number"
                min="-90"
                max="90"
                step="any"
                value={hotelForm.attendanceLocation.latitude}
                onChange={(e) => setHotelForm({
                  ...hotelForm,
                  attendanceLocation: { ...hotelForm.attendanceLocation, latitude: e.target.value }
                })}
                placeholder="e.g. 25.7617"
              />
              <Input
                label="Hotel Longitude"
                type="number"
                min="-180"
                max="180"
                step="any"
                value={hotelForm.attendanceLocation.longitude}
                onChange={(e) => setHotelForm({
                  ...hotelForm,
                  attendanceLocation: { ...hotelForm.attendanceLocation, longitude: e.target.value }
                })}
                placeholder="e.g. -80.1918"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Leave both coordinates empty to disable GPS attendance until the hotel location is configured.
            </p>
          </div>
        </form>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={showProfileEdit}
        onClose={closeProfileEdit}
        title="Edit Personal Profile"
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closeProfileEdit} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" form="profile-edit-form" variant="secondary" loading={loading}>
              Update User Profile
            </Button>
          </>
        }
      >
        <form id="profile-edit-form" onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
            />
            <PhoneInput
              label="Mobile Number"
              value={profileForm.phone}
              defaultCountry="IN"
              onChange={(phone) => setProfileForm({ ...profileForm, phone })}
            />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Change Security Password</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Current Password"
                type="password"
                value={profileForm.currentPassword}
                onChange={(e) => setProfileForm({ ...profileForm, currentPassword: e.target.value })}
                placeholder="Leave blank to keep current"
              />
              <Input
                label="New Password"
                type="password"
                value={profileForm.newPassword}
                onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                placeholder="Minimum 6 characters"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
