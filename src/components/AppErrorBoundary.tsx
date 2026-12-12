import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Recovered app rendering error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Something needs a refresh</Text>
        <Text style={styles.message}>Your room data is safe. Try opening the app view again.</Text>
        <TouchableOpacity style={styles.button} onPress={() => this.setState({ hasError: false })}>
          <Text style={styles.buttonText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121B32', alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { color: '#F5F7FF', fontSize: 20, fontWeight: '700' },
  message: { color: '#B0BDD7', fontSize: 14, textAlign: 'center', marginTop: 8 },
  button: { marginTop: 20, backgroundColor: '#5B4FDB', paddingHorizontal: 20, height: 44, borderRadius: 8, justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
