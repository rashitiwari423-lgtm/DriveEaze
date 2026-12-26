import React from 'react';
import { BookingWizardModal } from '../../features/bookings/BookingWizardModal';

export const NewBookingModal: React.FC<{
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  defaultStartTime?: string;
  defaultInstructorId?: string;
  defaultVehicleId?: string;
  defaultLearnerId?: string;
}> = (props) => <BookingWizardModal {...props} />;
