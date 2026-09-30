import React from 'react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

interface PhoneInputFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const PhoneInputField: React.FC<PhoneInputFieldProps> = ({
  id,
  label,
  value,
  onChange,
  disabled,
}) => {
  return (
    <div className="form-group">
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2"
      >
        {label}
      </label>
      <PhoneInput
        country="us"
        value={value}
        onChange={onChange}
        disabled={disabled}
        inputProps={{
          id,
          name: id,
          required: true,
        }}
        inputStyle={{
          width: '100%',
          borderRadius: '0.75rem', // rounded-xl
          border: '1px solid #e5e7eb', // gray-200
          padding: '12px 16px 12px 48px', // matched padding
          height: '46px', // Matches py-3 approx
          boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
          fontSize: '0.875rem',
        }}
        buttonStyle={{
          borderRadius: '0.75rem 0 0 0.75rem',
          border: '1px solid #e5e7eb',
          backgroundColor: '#f9fafb',
        }}
      />
    </div>
  );
};

export default PhoneInputField;
