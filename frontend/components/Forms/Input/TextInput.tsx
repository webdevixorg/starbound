import React from 'react';

interface TextInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  disabled?: boolean;
}

const TextInput: React.FC<TextInputProps> = ({
  id,
  name,
  label,
  value,
  onChange,
  type = 'text',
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
      <input
        type={type}
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="w-full px-4 py-3 border border-gray-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF003E]/20 focus:border-[#ff003eeb] disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors text-sm"
      />
    </div>
  );
};

export default TextInput;
