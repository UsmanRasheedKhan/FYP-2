import React, { useState, useEffect } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../supabaseClient';

const ForgotPasswordScreen = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const [statusMessage, setStatusMessage] = useState('');
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    // 🔥 NEW: Cooldown state
    const [cooldown, setCooldown] = useState(0);

    const isBusy = isSendingOtp;

    // 🔥 NEW: Cooldown timer effect
    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setTimeout(() => {
                setCooldown(cooldown - 1);
            }, 1000);
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [cooldown]);

    const normalizedEmail = () => email.trim().toLowerCase();

    const validateEmail = () => {
        const value = normalizedEmail();
        if (!value) {
            setEmailError('Email is required.');
            return false;
        }
        if (!/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(value)) {
            setEmailError('Please enter a valid email format.');
            return false;
        }
        setEmailError('');
        return true;
    };

    const handleSendOtp = async () => {
        // 🔥 NEW: Cooldown check
        if (cooldown > 0) {
            Alert.alert(
                "Please Wait", 
                `Try again in ${cooldown} seconds`
            );
            return;
        }

        if (!validateEmail()) {
            return;
        }

        setStatusMessage('');
        setIsSendingOtp(true);

        try {
            const { error } = await supabase.auth.signInWithOtp({
                email: normalizedEmail(),
                options: {
                    shouldCreateUser: false,
                },
            });

            if (error) {
                throw error;
            }

            setStatusMessage('OTP sent! Check your email for the 6-digit code.');
            
            // 🔥 NEW: Set 60 second cooldown
            setCooldown(60);

            navigation.navigate('OtpVerification', {
                email: normalizedEmail(),
                initialCooldown: 60,
            });
        } catch (error) {
            console.error('Error sending OTP:', error);
            Alert.alert('Could not send OTP', error.message || 'Please try again later.');
        } finally {
            setIsSendingOtp(false);
        }
    };
    
    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView 
                style={styles.keyboardAvoidingView}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <LinearGradient
                    colors={['#FF7E1D', '#FFD464']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.backgroundGradient}
                >
                    <View style={styles.card}>
                        <LinearGradient
                            colors={['#FF7E1D', '#FFD464']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.iconCircle}
                        >
                            <MaterialIcons name="email" size={50} color="#fff" />
                        </LinearGradient>

                        <Text style={styles.title}>Forgot Password?</Text>
                        
                        <Text style={styles.subtitle}>
                            Enter your email to receive an OTP. Verify it here and set a brand new password without leaving the app.
                        </Text>

                        <Text style={styles.inputLabel}>Email Address</Text>
                        <TextInput
                            style={[styles.textInput, emailError && styles.inputErrorBorder]}
                            placeholder="Enter your email address"
                            placeholderTextColor="#a0a0a0"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                            onBlur={validateEmail}
                            editable={!isSendingOtp}
                        />
                        {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}

                        {statusMessage ? (
                            <Text style={[styles.messageText, styles.successText]}>{statusMessage}</Text>
                        ) : null}

                        <TouchableOpacity 
                            onPress={handleSendOtp} 
                            style={styles.sendButtonContainer}
                            disabled={isSendingOtp || cooldown > 0} // 🔥 Disable during cooldown
                        >
                            <LinearGradient
                                colors={['#FFD464', '#FF7E1D']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={[styles.sendButtonGradient, (isSendingOtp || cooldown > 0) && { opacity: 0.6 }]}
                            >
                                {isSendingOtp ? (
                                    <ActivityIndicator color="#fff" size="small" />
                                ) : (
                                    <Text style={styles.sendButtonText}>
                                        {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send OTP'} {/* 🔥 Show countdown */}
                                    </Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            onPress={() => navigation.goBack()} 
                            style={styles.backButton}
                            disabled={isBusy}
                        >
                            <MaterialIcons name="arrow-back" size={20} color="#666" />
                            <Text style={styles.backButtonText}>Back to Sign In</Text>
                        </TouchableOpacity>

                    </View>
                </LinearGradient>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#FCF3E7',
    },
    keyboardAvoidingView: {
        flex: 1,
    },
    backgroundGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        width: '90%',
        maxWidth: 400,
        backgroundColor: '#fff',
        borderRadius: 30,
        padding: 30,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.15,
        shadowRadius: 15,
        elevation: 10,
    },
    iconCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 25,
        shadowColor: '#FF7E1D',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    title: {
        fontSize: 26,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 14,
        color: '#777',
        textAlign: 'center',
        marginBottom: 30,
        lineHeight: 20,
    },
    inputLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: '#555',
        alignSelf: 'flex-start',
        marginBottom: 8,
        marginTop: 15,
    },
    textInput: {
        width: '100%',
        height: 50,
        backgroundColor: '#f0f0f0',
        borderRadius: 12,
        paddingHorizontal: 15,
        fontSize: 16,
        color: '#333',
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    inputErrorBorder: {
        borderColor: '#FF3B30',
        backgroundColor: '#FFF8F8',
    },
    errorText: {
        fontSize: 12,
        color: '#FF3B30',
        marginTop: 5,
        fontWeight: '500',
        alignSelf: 'flex-start',
    },
    successText: {
        fontSize: 14,
        color: '#28A745',
        marginTop: 15,
        fontWeight: '600',
        textAlign: 'center',
    },
    messageText: {
        marginTop: 10,
        marginBottom: 10,
        width: '100%',
    },
    sendButtonContainer: {
        marginTop: 30,
        width: '100%',
    },
    sendButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 30,
        shadowColor: '#FF7E1D',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    sendButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    backButton: {
        marginTop: 25,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
    },
    backButtonText: {
        color: '#666',
        fontSize: 16,
        fontWeight: '600',
        marginLeft: 8,
    }
});

export default ForgotPasswordScreen;