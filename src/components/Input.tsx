import { useAppTheme } from '../theme/useAppTheme';
import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<TextInput, InputProps>(({ label, error, style, onFocus, onBlur, autoCorrect, ...props }, ref) => {
  const { styles, palette } = useAppTheme(baseStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TextInput
        ref={ref}
        style={[
          styles.input,
          props.multiline && { minHeight: 100, maxHeight: 180, textAlignVertical: 'top', paddingVertical: 12 },
          focused && styles.inputFocused,
          error ? styles.inputError : null,
          style,
        ]}
        placeholderTextColor="#B0BDD7"
        selectionColor={palette.accent}
        autoCorrect={autoCorrect ?? false}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
});

Input.displayName = 'Input';

const baseStyles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  label: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0D1529',
    color: '#F5F7FF',
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 48,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#293A5C',
    fontSize: 15,
  },
  inputFocused: {
    borderColor: '#A89AFF',
    backgroundColor: '#121B32',
  },
  inputError: {
    borderColor: '#FF6B6B',
  },
  errorText: {
    color: '#F87171',
    fontSize: 12,
    marginTop: 4,
  },
});
