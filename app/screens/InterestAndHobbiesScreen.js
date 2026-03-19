import React, { useState, useCallback, memo, useEffect } from 'react';
import {
    StyleSheet,
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    Alert,
    Dimensions,
    Modal,
    SafeAreaView,
    ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../supabaseClient';

const { width, height } = Dimensions.get('window');

const REST_API_URL = 'https://oyavjqycsjfcnzlshdsu.supabase.co/rest/v1/user_profiles'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YXZqcXljc2pmY256bHNoZHN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxNTgwMjcsImV4cCI6MjA3NTczNDAyN30.22cwyIWSBmhLefCvobdbH42cPSTnw_NmSwbwaYvyLy4';

const MAX_MAIN_CATEGORIES = 3;
const MAX_SUB_CATEGORIES = 2;
const AWARD_AMOUNT = 50;

// ==================== INTEREST DATA (WITH COLORS FOR MODALS) ====================
const INTEREST_DATA = [
    {
        id: 'sports',
        name: 'Sports',
        icon: 'tennis-ball',
        color: '#FF6B6B',
        subCategories: ['Cricket', 'Football/Soccer', 'Basketball', 'Tennis', 'Running/Marathon', 'Gym/Weight Training', 'Yoga/Pilates', 'Other Sports'],
    },
    {
        id: 'reading',
        name: 'Reading',
        icon: 'book-open',
        color: '#4A90E2',
        subCategories: ['Fiction', 'Non-Fiction', 'Biography', 'Self-Help', 'Poetry', 'Magazines/News'],
    },
    {
        id: 'art',
        name: 'Arts & Culture',
        icon: 'palette',
        color: '#9B59B6',
        subCategories: [
            'Painting/Drawing',
            'Sculpting',
            'Photography',
            'Graphic Design',
            'Crafting',
            'Music (Instrumental)',
            'Rapping',
            'Beatboxing',
            'Singing/Vocal',
            'Dancing/Choreography',
            'Acting/Theatre'
        ],
    },
    {
        id: 'travel',
        name: 'Travelling',
        icon: 'airplane',
        color: '#2ECC71',
        subCategories: ['Adventure Travel', 'Cultural Trips', 'Road Trips', 'Local Sightseeing', 'Backpacking'],
    },
    {
        id: 'fitness',
        name: 'Fitness',
        icon: 'dumbbell',
        color: '#1ABC9C',
        subCategories: ['Aerobics', 'Cardio', 'Weightlifting', 'Hiking', 'Martial Arts'],
    },
    {
        id: 'digital',
        name: 'Digital',
        icon: 'laptop',
        color: '#F39C12',
        subCategories: ['Gaming', 'Coding/Programming', 'Social Media', 'Content Creation', 'Tech Gadgets'],
    },
    {
        id: 'gardening',
        name: 'Gardening',
        icon: 'flower',
        color: '#27AE60',
        subCategories: ['Indoor Plants', 'Vegetable Gardening', 'Landscape Design', 'Bonsai'],
    },
    {
        id: 'food',
        name: 'Food',
        icon: 'food',
        color: '#E67E22',
        subCategories: ['Cooking', 'Baking', 'Fine Dining', 'Street Food', 'Food Reviewing'],
    },
    {
        id: 'streaming',
        name: 'Streaming & TV',
        icon: 'television-play',
        color: '#34495E',
        subCategories: ['Netflix/HBO/Hulu', 'YouTube (Long-form)', 'TikTok/Reels (Short-form)', 'Gaming Streams (Twitch)', 'Sports Broadcasts', 'Documentaries/News'],
    },
    {
        id: 'finance',
        name: 'Finance & Investing',
        icon: 'chart-line',
        color: '#8E44AD',
        subCategories: ['Stock Market/Trading', 'Personal Budgeting', 'Cryptocurrency/NFTs', 'Real Estate', 'Entrepreneurship', 'Side Hustles'],
    },
    {
        id: 'fashion',
        name: 'Fashion & Style',
        icon: 'hanger',
        color: '#E91E63',
        subCategories: ['Streetwear', 'Luxury & High-End Brands', 'Sustainable Fashion', 'Thrift/Vintage Shopping', 'Style & Grooming Tips', 'Cosmetics & Skincare'],
    },
    {
        id: 'automotive',
        name: 'Automotive',
        icon: 'car',
        color: '#7F8C8D',
        subCategories: ['Cars/Bikes Reviews', 'Car Modifications/DIY', 'Racing & Motorsport', 'Vintage & Classic Cars', 'Electric Vehicles (EVs)', 'Auto Repair/Maintenance'],
    },
];

const SuccessRewardModal = ({ visible, onClose, awardedAmount, navigation, userRole, isEditMode }) => {
  const handleOKPress = () => {
    onClose();
    
    if (isEditMode) {
      navigation.navigate('ProfileViewScreen', { 
        refreshedProfile: true,
        showSuccessMessage: 'Interests updated successfully!'
      });
    } else {
      if (userRole === 'creator') {
        navigation.reset({
          index: 0,
          routes: [{ 
            name: 'CreatorDashboard',
            params: { 
              awardedAmount: awardedAmount,
              showMessage: `₹${awardedAmount} added to your wallet!`
            }
          }],
        });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ 
            name: 'FillerDashboard',
            params: { 
              awardedAmount: awardedAmount,
              showSurveyUnlockPopup: true
            }
          }],
        });
      }
    }
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.rewardModalContent}>
          <View style={styles.checkmarkCircle}>
            <MaterialIcons name="check" size={40} color="#fff" />
          </View>

          <Text style={styles.rewardModalTitle}>
            {isEditMode ? 'Updated Successfully! 🎉' : 'Profile Complete! 🎉'}
          </Text>
          <Text style={styles.rewardModalMessage}>
            {isEditMode 
              ? 'Your interests & hobbies have been updated successfully!' 
              : 'You have successfully completed your profile!'}
          </Text>
          
          {!isEditMode && (
            <View style={styles.notificationBox}>
              <MaterialIcons name="account-balance-wallet" size={20} color="#FF7E1D" />
              <Text style={styles.notificationText}>
                PKR {awardedAmount} has been added to your wallet
              </Text>
            </View>
          )}

          <TouchableOpacity onPress={handleOKPress} style={styles.rewardModalButtonContainer}>
            <LinearGradient
              colors={['#FF7E1D', '#FFD464']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.rewardModalButtonGradient}
            >
              <Text style={styles.rewardModalButtonText}>
                {isEditMode ? 'Back to Profile' : (userRole === 'creator' ? 'Go to Creator Dashboard' : 'Go to Filler Dashboard')}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const SubCategoryModalComponent = ({ visible, onClose, category, selectedInterests, saveSubInterests }) => {
    const [tempSelectedSubs, setTempSelectedSubs] = useState([]);
    const [modalError, setModalError] = useState('');

    useEffect(() => {
        if (visible && category) {
            const currentSubs = selectedInterests[category.id] || [];
            setTempSelectedSubs(currentSubs);
            setModalError('');
        }
    }, [visible, category, selectedInterests]);

    if (!category) return null;

    const currentSubCount = tempSelectedSubs.length;

    const toggleLocalSubInterest = (subInterest) => {
        setModalError('');

        setTempSelectedSubs(prevSubs => {
            if (prevSubs.includes(subInterest)) {
                return prevSubs.filter(item => item !== subInterest);
            } else {
                if (prevSubs.length >= MAX_SUB_CATEGORIES) {
                    setModalError(`You can select a maximum of ${MAX_SUB_CATEGORIES} interests in this category.`);
                    return prevSubs;
                }
                return [...prevSubs, subInterest];
            }
        });
    };

    const handleDone = () => {
        if (tempSelectedSubs.length === 0) {
            setModalError(`Please select at least one sub-interest for ${category.name}, or tap the back arrow to deselect the main category.`);
            return;
        }
        
        saveSubInterests(category.id, tempSelectedSubs);
    };

    return (
        <Modal
            animationType="slide"
            transparent={false}
            visible={visible}
            onRequestClose={onClose}
        >
            <SafeAreaView style={styles.modalContainer}>
                <View style={styles.modalHeader}>
                    <TouchableOpacity onPress={onClose} style={styles.modalCloseButton}>
                        <MaterialIcons name="arrow-back" size={28} color="#333" />
                    </TouchableOpacity>
                    <Text style={styles.modalTitle}>Interests in {category.name}</Text>
                    <View style={{ width: 28 }} />
                </View>

                <ScrollView contentContainerStyle={styles.modalContent}>
                    {modalError ? <Text style={styles.modalErrorText}>{modalError}</Text> : null}

                    <View style={styles.subCategoryListWrapper}>
                        <LinearGradient
                            colors={['#FFD464', '#FCF3E7']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.subCategoryGradientBorderModal}
                        >
                            <View style={styles.subCategoryInnerContentModal}>
                                {category.subCategories.map((sub, index) => {
                                    const isSubSelected = tempSelectedSubs.includes(sub);
                                    const isDisabled = currentSubCount >= MAX_SUB_CATEGORIES && !isSubSelected;

                                    return (
                                        <TouchableOpacity
                                            key={index}
                                            style={[
                                                styles.subCategoryItem,
                                                isSubSelected && styles.subCategoryItemSelected,
                                                isDisabled && styles.subCategoryItemDisabled
                                            ]}
                                            onPress={() => toggleLocalSubInterest(sub)}
                                            disabled={isDisabled}
                                        >
                                            <MaterialIcons
                                                name={isSubSelected ? 'check-circle' : 'radio-button-unchecked'}
                                                size={18}
                                                color={isSubSelected ? '#FFFFFF' : (isDisabled ? '#ccc' : '#999')}
                                                style={{ marginRight: 5 }}
                                            />
                                            <Text style={[
                                                styles.subCategoryTextModal,
                                                isSubSelected && styles.subCategoryTextSelected,
                                                isDisabled && styles.subCategoryTextDisabled
                                            ]}>
                                                {sub}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </LinearGradient>
                    </View>
                </ScrollView>

                <TouchableOpacity 
                    onPress={handleDone} 
                    style={styles.modalDoneButtonContainer}
                >
                    <LinearGradient
                        colors={['#FF7E1D', '#FFD464']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.saveButtonGradient}
                    >
                        <Text style={styles.saveButtonText}>Done</Text>
                    </LinearGradient>
                </TouchableOpacity>
            </SafeAreaView>
        </Modal>
    );
};

const SubCategoryModal = memo(SubCategoryModalComponent);

const InterestAndHobbiesScreen = ({ navigation, route }) => {
    const currentStep = route.params?.editMode ? null : 4;
    const totalSteps = 4;
    const progress = currentStep ? (currentStep / totalSteps) * 100 : 100;

    const [selectedInterests, setSelectedInterests] = useState({});
    const [modalVisible, setModalVisible] = useState(false);
    const [successModalVisible, setSuccessModalVisible] = useState(false);
    const [currentCategory, setCurrentCategory] = useState(null);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [userRole, setUserRole] = useState('');
    const [shouldAwardBonus, setShouldAwardBonus] = useState(false);
    const [comingFrom, setComingFrom] = useState('');
    const [canEdit, setCanEdit] = useState(true);
    const [nextEditDate, setNextEditDate] = useState('');

    const mainCategoryCount = Object.keys(selectedInterests).length;
    const isEditMode = route.params?.editMode || false;

    useEffect(() => {
        const getUserRole = async () => {
            try {
                const userSession = await AsyncStorage.getItem('@supabase_session');
                if (userSession) {
                    const session = JSON.parse(userSession);
                    const role = session.user.user_metadata?.user_role || 'filler';
                    setUserRole(role);
                }
            } catch (error) {
                console.error('Error getting user role:', error);
            }
        };

        getUserRole();
        
        if (route.params) {
            if (route.params.userRole) {
                setUserRole(route.params.userRole);
            }
            if (route.params.shouldAwardBonus) {
                setShouldAwardBonus(true);
            }
            if (route.params.comingFrom) {
                setComingFrom(route.params.comingFrom);
            }
            if (route.params.currentHobbies) {
                setSelectedInterests(route.params.currentHobbies);
            }
            if (route.params.lastUpdated || route.params.profileCreatedAt) {
                checkEditPermission(route.params.lastUpdated, route.params.profileCreatedAt);
            }
        }
    }, [route.params]);

    const checkEditPermission = (lastUpdated, profileCreatedAt) => {
        const referenceDate = lastUpdated ? new Date(lastUpdated) : new Date(profileCreatedAt);
        
        if (!referenceDate || isNaN(referenceDate.getTime())) {
            setCanEdit(true);
            return;
        }

        const today = new Date();
        
        // Calculate months difference (6 months for hobbies)
        const diffMonths = (today.getFullYear() - referenceDate.getFullYear()) * 12 
          + (today.getMonth() - referenceDate.getMonth());
        
        const canEditNow = diffMonths >= 6;
        setCanEdit(canEditNow);

        if (!canEditNow) {
            const nextUpdateDate = new Date(referenceDate);
            nextUpdateDate.setMonth(nextUpdateDate.getMonth() + 6);
            
            // Format the date nicely
            const formattedDate = nextUpdateDate.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
            
            setNextEditDate(formattedDate);
        }
    };

    const toggleMainCategory = (categoryItem) => {
        if (!canEdit && isEditMode) {
            Alert.alert(
                'Editing Locked',
                `You can edit interests & hobbies only once every 6 months.\n\nYou can edit again on:\n${nextEditDate}`,
                [{ text: 'OK' }]
            );
            return;
        }

        const categoryId = categoryItem.id;
        const isCurrentlySelected = selectedInterests.hasOwnProperty(categoryId);

        if (!isCurrentlySelected && mainCategoryCount >= MAX_MAIN_CATEGORIES) {
            setError(`You can select a maximum of ${MAX_MAIN_CATEGORIES} main categories.`);
            return;
        }

        setError('');
        setCurrentCategory(categoryItem);
        setModalVisible(true);
    };

    const saveSubInterests = useCallback((categoryId, updatedSubInterests) => {
        setSelectedInterests(prev => {
            const newState = { ...prev };

            if (updatedSubInterests.length === 0) {
                delete newState[categoryId];
            } else {
                newState[categoryId] = updatedSubInterests;
            }

            return newState;
        });
        setModalVisible(false);
    }, []);

    const handleSave = async () => {
        if (!canEdit && isEditMode) {
            Alert.alert(
                'Editing Locked',
                `You can edit interests & hobbies only once every 6 months.\n\nYou can edit again on:\n${nextEditDate}`,
                [{ text: 'OK' }]
            );
            return;
        }

        const totalMainSelections = Object.keys(selectedInterests).length;

        if (totalMainSelections === 0) {
            setError('Please select at least one main interest category and its sub-interests to finish your profile.');
            return;
        }

        if (totalMainSelections > MAX_MAIN_CATEGORIES) {
            setError(`You have selected more than the maximum allowed ${MAX_MAIN_CATEGORIES} main categories. Please adjust.`);
            return;
        }

        setError('');
        setIsLoading(true);

        try {
            const {
                data: { session },
                error: sessionError,
              } = await supabase.auth.getSession();
              
              if (sessionError || !session) {
                Alert.alert("Session Expired", "Please sign in again.");
                navigation.navigate("SignIn");
                return;
              }

            const accessToken = session.access_token;
            const authUserID = route.params?.userId || session.user.id;
            const userRole = session.user.user_metadata?.user_role || 'filler';

            const payload = {
                hobbies_data: selectedInterests,
                hobbies_last_updated: new Date().toISOString(),
            };

            // If not in edit mode, update profile completion fields
            if (!isEditMode) {
                payload.profile_completed = true;
                payload.profile_completed_at = new Date().toISOString();
                payload.profile_completed_step = 4;
            }

            const response = await fetch(`${REST_API_URL}?user_id=eq.${authUserID}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${accessToken}`,
                    'apikey': SUPABASE_ANON_KEY,
                    'Prefer': 'return=representation', 
                },
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                console.log('Interests saved successfully.');
                
                if (!isEditMode) {
                    try {
                        const getWalletResponse = await fetch(`${REST_API_URL}?user_id=eq.${authUserID}&select=wallet_balance`, {
                            headers: {
                                'Authorization': `Bearer ${accessToken}`,
                                'apikey': SUPABASE_ANON_KEY,
                                'Content-Type': 'application/json'
                            }
                        });
                        
                        let currentBalance = 0;
                        if (getWalletResponse.ok) {
                            const walletData = await getWalletResponse.json();
                            if (walletData && walletData.length > 0) {
                                currentBalance = walletData[0].wallet_balance || 0;
                            }
                        }
                        
                        const newBalance = currentBalance + AWARD_AMOUNT;
                        
                        const rewardReason = userRole === 'creator' 
                          ? 'Profile completion bonus (Creator)' 
                          : 'Profile completion bonus';
                          
                        const updateWalletResponse = await fetch(`${REST_API_URL}?user_id=eq.${authUserID}`, {
                            method: 'PATCH',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${accessToken}`,
                                'apikey': SUPABASE_ANON_KEY,
                            },
                            body: JSON.stringify({ 
                                wallet_balance: newBalance,
                                last_reward_received: new Date().toISOString(),
                                reward_reason: rewardReason
                            }),
                        });
                        
                        if (updateWalletResponse.ok) {
                            console.log(`✅ Wallet updated: ${currentBalance} + ${AWARD_AMOUNT} = ${newBalance}`);
                        }
                    } catch (walletError) {
                        console.error('Error updating wallet:', walletError);
                    }
                }
                
                setSuccessModalVisible(true);
            } else {
                const errorText = await response.text();
                console.error('Update Failed:', response.status, errorText);
                Alert.alert("Save Error", "Could not save interests.");
                setIsLoading(false);
            }

        } catch (apiError) {
            console.error("Network Error:", apiError);
            Alert.alert("System Error", "An unexpected error occurred.");
            setIsLoading(false);
        }
    };

    const renderCategoryItem = (item) => {
        const isSelected = selectedInterests[item.id] && selectedInterests[item.id].length > 0;
        const currentSubCount = selectedInterests[item.id] ? selectedInterests[item.id].length : 0;
        const isDisabled = (!canEdit && isEditMode) || (!isSelected && mainCategoryCount >= MAX_MAIN_CATEGORIES);

        return (
            <View key={item.id} style={styles.categoryWrapper}>
                <TouchableOpacity
                    style={[
                        styles.categoryButton,
                        isSelected && styles.categoryButtonSelected,
                        isDisabled && styles.categoryButtonDisabled
                    ]}
                    onPress={() => toggleMainCategory(item)}
                    disabled={isDisabled || isLoading}
                >
                    <View style={styles.categoryIconContainer}>
                        <MaterialCommunityIcons
                            name={item.icon}
                            size={24}
                            color={isSelected ? '#fff' : '#FF7E1D'}
                        />
                    </View>
                    <Text style={[styles.categoryText, isSelected && styles.categoryTextSelected]}>
                        {item.name}
                    </Text>
                    {isSelected && (
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>{currentSubCount}</Text>
                        </View>
                    )}
                    {(!canEdit && isEditMode) && (
                        <View style={[
                            styles.lockOverlay,
                            !isSelected && styles.lockOverlayHidden
                        ]}>
                            <MaterialIcons name="lock" size={20} color="#fff" />
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.topNav}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navIcon} disabled={isLoading}>
                    <MaterialIcons name="keyboard-arrow-left" size={30} color="#FF7E1D" />
                </TouchableOpacity>

                {currentStep && (
                    <View style={styles.progressBarContainer}>
                        <View style={styles.progressBarTrack}>
                            <LinearGradient
                                colors={['#FF7E1D', '#FFD464']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.progressBarFill, { width: `${progress}%` }]}
                            />
                        </View>
                        <Text style={styles.stepText}>
                            Progress: <Text style={{fontWeight: 'bold', color: '#FF7E1D'}}>Step {currentStep}</Text> of {totalSteps}
                        </Text>
                    </View>
                )}
                
                {isEditMode && (
                    <View style={styles.editModeHeader}>
                        <Text style={styles.editModeTitle}>Edit Interests & Hobbies</Text>
                    </View>
                )}
                
                <View style={styles.navIcon} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={['#FF7E1D', '#FFD464']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.iconGradientContainer}
                        >
                            <MaterialIcons name="favorite" size={24} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>
                            {isEditMode ? 'Edit Interests & Hobbies' : 'Interest & Hobbies'}
                        </Text>
                    </View>

                    {isEditMode && (
                        <View style={[
                            styles.editModeStatus,
                            { 
                                backgroundColor: canEdit ? 'rgba(76, 175, 80, 0.1)' : 'rgba(255, 126, 29, 0.1)',
                                borderColor: canEdit ? 'rgba(76, 175, 80, 0.3)' : 'rgba(255, 126, 29, 0.3)',
                                borderWidth: 1
                            }
                        ]}>
                            <MaterialIcons 
                                name={canEdit ? "lock-open" : "lock"} 
                                size={16} 
                                color={canEdit ? '#4CAF50' : '#FF7E1D'} 
                            />
                            <Text style={[
                                styles.editModeStatusText,
                                { color: canEdit ? '#4CAF50' : '#FF7E1D' }
                            ]}>
                                {canEdit ? 'Editable Now' : 'Locked'}
                            </Text>
                        </View>
                    )}

                    {error ? <Text style={styles.errorText}>{error}</Text> : null}

                    <Text style={styles.instructions}>
                        {isEditMode 
                            ? `Select up to ${MAX_MAIN_CATEGORIES} main categories and ${MAX_SUB_CATEGORIES} sub-interests per category. You can edit this only once every 6 months.`
                            : `Select up to ${MAX_MAIN_CATEGORIES} main categories and ${MAX_SUB_CATEGORIES} sub-interests per category. This helps us match you with relevant surveys.`}
                    </Text>

                    <View style={styles.selectionInfo}>
                        <Text style={styles.selectionCount}>
                            Selected: {mainCategoryCount}/{MAX_MAIN_CATEGORIES} main categories
                        </Text>
                    </View>

                    <View style={styles.gridContainer}>
                        {INTEREST_DATA.map(renderCategoryItem)}
                    </View>

                    <TouchableOpacity 
                        onPress={handleSave} 
                        style={[
                            styles.saveButtonContainer,
                            (!canEdit && isEditMode) && styles.saveButtonDisabled,
                            isLoading && styles.saveButtonDisabled
                        ]}
                        disabled={(!canEdit && isEditMode) || isLoading}
                    >
                        <LinearGradient
                            colors={(!canEdit && isEditMode) ? ['#cccccc', '#dddddd'] : ['#FF7E1D', '#FFD464']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.saveButtonGradient}
                        >
                            {isLoading ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <>
                                    <MaterialIcons name="check" size={20} color="#fff" />
                                    <Text style={styles.saveButtonText}>
                                        {isEditMode ? 'Update Interests' : 'Save & Finish'}
                                    </Text>
                                </>
                            )}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>

            <SubCategoryModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                category={currentCategory}
                selectedInterests={selectedInterests}
                saveSubInterests={saveSubInterests}
            />

            <SuccessRewardModal
                visible={successModalVisible}
                onClose={() => setSuccessModalVisible(false)}
                awardedAmount={AWARD_AMOUNT}
                navigation={navigation}
                userRole={userRole}
                isEditMode={isEditMode}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FCF3E7',
    },
    topNav: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 50,
        paddingHorizontal: 15,
        paddingBottom: 10,
    },
    navIcon: {
        padding: 5,
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'flex-start'
    },
    progressBarContainer: {
        flex: 1,
        alignItems: 'center',
        marginHorizontal: 10,
    },
    stepText: {
        fontSize: 12,
        color: '#666',
        marginTop: 4,
        fontWeight: '500',
    },
    progressBarTrack: {
        width: '100%',
        height: 6,
        backgroundColor: '#F7E0C1',
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
    },
    editModeHeader: {
        flex: 1,
        alignItems: 'center',
    },
    editModeTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
    },
    scrollContent: {
        paddingHorizontal: 20,
        alignItems: 'center',
        paddingBottom: 40,
    },
    card: {
        width: '100%',
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 25,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    iconGradientContainer: {
        padding: 8,
        borderRadius: 10,
        marginRight: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
    },
    editModeStatus: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        borderRadius: 10,
        marginBottom: 15,
        alignSelf: 'flex-start',
    },
    editModeStatusText: {
        fontSize: 14,
        fontWeight: '500',
        marginLeft: 8,
    },
    instructions: {
        fontSize: 14,
        color: '#666',
        marginBottom: 15,
        lineHeight: 20,
    },
    selectionInfo: {
        backgroundColor: 'rgba(255, 126, 29, 0.1)',
        padding: 10,
        borderRadius: 10,
        marginBottom: 20,
        alignItems: 'center',
    },
    selectionCount: {
        fontSize: 14,
        color: '#FF7E1D',
        fontWeight: '600',
    },
    errorText: {
        fontSize: 14,
        color: '#FF3B30',
        textAlign: 'center',
        marginBottom: 15,
        fontWeight: '500',
        backgroundColor: 'rgba(255, 59, 48, 0.1)',
        padding: 10,
        borderRadius: 8,
    },
    gridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: 20,
    },
    categoryWrapper: {
        width: '48%',
        marginBottom: 15,
    },
    categoryButton: {
        width: '100%',
        height: 110,
        backgroundColor: '#f7f7f7',
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 15,
        position: 'relative',
        borderWidth: 1,
        borderColor: '#f7f7f7',
    },
    categoryButtonSelected: {
        backgroundColor: '#FF7E1D',
        borderColor: '#FF7E1D',
        shadowColor: '#FF7E1D',
        shadowOpacity: 0.5,
        shadowRadius: 5,
        elevation: 5,
    },
    categoryButtonDisabled: {
        opacity: 0.5,
    },
    categoryIconContainer: {
        marginBottom: 8,
    },
    categoryText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#333',
        textAlign: 'center',
    },
    categoryTextSelected: {
        color: '#fff',
    },
    badge: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: '#fff',
        borderRadius: 10,
        width: 22,
        height: 22,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#FF7E1D',
    },
    badgeText: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#FF7E1D',
    },
    lockOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
    },
    lockOverlayHidden: {
        display: 'none',
    },
    modalContainer: {
        flex: 1,
        backgroundColor: '#FCF3E7',
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        paddingTop: 10,
    },
    modalCloseButton: {
        padding: 5,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#333',
    },
    modalContent: {
        paddingBottom: 20,
    },
    modalErrorText: {
        fontSize: 14,
        color: '#FF3B30',
        textAlign: 'center',
        marginBottom: 10,
        fontWeight: '500',
    },
    subCategoryListWrapper: {
        width: '100%',
        alignSelf: 'center',
    },
    subCategoryGradientBorderModal: {
        borderRadius: 15,
        padding: 1,
        marginTop: 10,
        backgroundColor: '#fff',
    },
    subCategoryInnerContentModal: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    subCategoryItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 15,
        marginVertical: 3,
        borderRadius: 10,
    },
    subCategoryItemSelected: {
        backgroundColor: '#FF7E1D',
        shadowColor: '#FF7E1D',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 3,
    },
    subCategoryItemDisabled: {
        opacity: 0.6,
        backgroundColor: '#f7f7f7',
    },
    subCategoryTextModal: {
        fontSize: 14,
        color: '#333',
        flex: 1,
    },
    subCategoryTextSelected: {
        color: '#fff',
        fontWeight: '600',
    },
    subCategoryTextDisabled: {
        color: '#999',
        fontWeight: 'normal',
    },
    modalDoneButtonContainer: {
        paddingTop: 10,
        paddingBottom: 20,
        width: '100%',
        alignSelf: 'center',
    },
    saveButtonContainer: {
        marginTop: 10,
        alignSelf: 'flex-start',
        width: '100%',
    },
    saveButtonDisabled: {
        opacity: 0.7, 
    },
    saveButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        paddingHorizontal: 30,
        borderRadius: 30,
        shadowColor: '#FF7E1D',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 8,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(28, 42, 57, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    rewardModalContent: {
        width: width * 0.85,
        backgroundColor: '#fff',
        borderRadius: 15,
        padding: 30,
        alignItems: 'center',
    },
    checkmarkCircle: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: '#3CB371',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    rewardModalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1C2A39',
        marginBottom: 10,
    },
    rewardModalMessage: {
        fontSize: 16,
        color: '#555',
        textAlign: 'center',
        marginBottom: 15,
        lineHeight: 25,
    },
    notificationBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF5E6',
        padding: 12,
        borderRadius: 8,
        marginTop: 10,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#FFD464',
        width: '100%',
        justifyContent: 'center',
    },
    notificationText: {
        fontSize: 14,
        color: '#FF7E1D',
        marginLeft: 8,
        fontWeight: '600',
    },
    rewardModalButtonContainer: {
        width: '100%',
    },
    rewardModalButtonGradient: {
        paddingVertical: 15,
        borderRadius: 10,
        alignItems: 'center',
    },
    rewardModalButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
});

export default InterestAndHobbiesScreen;