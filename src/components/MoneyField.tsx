import React, { useEffect, useRef, useState } from 'react';
import { TextInput, TextInputProps } from 'react-native';
import { normalizeMoneyInput, parseMoneyInput, sanitizeMoneyInput } from '../services/moneyInput';

interface Props extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  amount: number | null | undefined;
  onAmountChange: (amount: number) => void;
  onClear?: () => void;
}

// The form stores numeric amounts; the focused field owns incomplete text such
// as “12.” or an empty override. External recalculation must not erase typing.
export function MoneyField({ amount, onAmountChange, onClear, onFocus, onBlur, ...props }: Props) {
  const focused = useRef(false);
  const [text, setText] = useState(amount == null ? '' : String(amount));
  useEffect(() => {
    if (!focused.current) setText(amount == null ? '' : String(amount));
  }, [amount]);
  return <TextInput {...props} value={text} keyboardType="decimal-pad" maxLength={12}
    onChangeText={value => {
      const next = sanitizeMoneyInput(value);
      setText(next);
      if (!next && onClear) onClear(); else onAmountChange(parseMoneyInput(next));
    }}
    onFocus={event => { focused.current = true; onFocus?.(event); }}
    onBlur={event => {
      focused.current = false;
      const next = normalizeMoneyInput(text);
      setText(next.text);
      if (!next.text && onClear) onClear(); else onAmountChange(next.amount);
      onBlur?.(event);
    }} />;
}
