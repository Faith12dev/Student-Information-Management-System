import React from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

export function Field({ label, value, onChangeText, placeholder, keyboardType = 'default', secureTextEntry = false, autoCapitalize, autoCorrect = true, styles }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || label}
        placeholderTextColor="#8490a3"
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize || (keyboardType === 'email-address' ? 'none' : 'sentences')}
        autoCorrect={autoCorrect}
      />
    </View>
  );
}

export function ChoiceRow({ label, choices, value, onChange, getValue = item => item, getLabel = item => item, styles }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choices}>
        {choices.map(item => {
          const selected = String(value) === String(getValue(item));
          return (
            <TouchableOpacity
              key={String(getValue(item))}
              style={[styles.choice, selected && styles.choiceSelected]}
              onPress={() => onChange(getValue(item))}
            >
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{getLabel(item)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Button({ title, onPress, disabled, color, styles }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.primaryButton, color ? { backgroundColor: color } : null, disabled && styles.disabledButton]}
    >
      <Text style={styles.primaryButtonText}>{title}</Text>
    </TouchableOpacity>
  );
}
