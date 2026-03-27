import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../../supabaseClient";

const { width } = Dimensions.get("window");

const SUPABASE_URL = "https://oyavjqycsjfcnzlshdsu.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YXZqcXljc2pmY256bHNoZHN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxNTgwMjcsImV4cCI6MjA3NTczNDAyN30.22cwyIWSBmhLefCvobdbH42cPSTnw_NmSwbwaYvyLy4";

const USER_PROFILES_URL = `${SUPABASE_URL}/rest/v1/user_profiles`;
const SURVEY_RESPONSES_URL = `${SUPABASE_URL}/rest/v1/survey_responses`;
const SURVEYS_URL = `${SUPABASE_URL}/rest/v1/surveys`;

const GREEN_CARD_SHOWN_KEY = "@filler_has_shown_green_card";
const PROFILE_CHECKED_KEY = "@filler_profile_complete_checked";

// Profile Mismatch Modal
const ProfileMismatchModal = ({ visible, onClose, missingFilters }) => {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={modalStyles.modalOverlay}>
        <View style={modalStyles.mismatchModalContent}>
          <View
            style={[modalStyles.iconCircle, { backgroundColor: "#FF6B6B" }]}
          >
            <MaterialIcons name="lock" size={35} color="#fff" />
          </View>

          <Text style={modalStyles.mismatchTitle}>Profile Doesn't Match</Text>

          <Text style={modalStyles.mismatchSubtitle}>
            This survey is only available for users with:
          </Text>

          <View style={modalStyles.filtersList}>
            {missingFilters.gender && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="wc" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Gender:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.gender}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.age && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons
                  name="calendar-today"
                  size={20}
                  color="#FF7E1D"
                />
                <Text style={modalStyles.filterText}>
                  Age:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.age}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.location && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="location-on" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Location:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.location}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.profession && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="work" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Profession:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.profession}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.education && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="school" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Education:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.education}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.marital_status && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="favorite" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Status:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.marital_status}
                  </Text>
                </Text>
              </View>
            )}
            {missingFilters.salary && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="account-balance-wallet" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Salary: <Text style={modalStyles.filterValue}>{missingFilters.salary}</Text>
                </Text>
              </View>
            )}
            {missingFilters.interests && (
              <View style={modalStyles.filterItem}>
                <MaterialIcons name="favorite" size={20} color="#FF7E1D" />
                <Text style={modalStyles.filterText}>
                  Interests:{" "}
                  <Text style={modalStyles.filterValue}>
                    {missingFilters.interests}
                  </Text>
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={modalStyles.mismatchButton}
          >
            <LinearGradient
              colors={["#FF7E1D", "#FFD464"]}
              style={modalStyles.mismatchButtonGradient}
            >
              <Text style={modalStyles.mismatchButtonText}>Got it</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return null;

  try {
    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return age;
  } catch (error) {
    console.error("Error calculating age:", error);
    return null;
  }
};

// Demographic filters check
const checkDemographicFilters = (userProfile, surveyFilters) => {
  if (!surveyFilters || Object.keys(surveyFilters).length === 0) {
    console.log("📊 No filters, survey accessible to all");
    return true;
  }

  console.log("📊 Checking filters:", JSON.stringify(surveyFilters));
  console.log("👤 User profile:", JSON.stringify(userProfile));

  try {
    // GENDER FILTER
    if (
      surveyFilters.genders &&
      Array.isArray(surveyFilters.genders) &&
      surveyFilters.genders.length > 0
    ) {
      if (!userProfile.gender) {
        console.log("❌ Gender: No user gender");
        return false;
      }

      const userGender = userProfile.gender?.toString().toLowerCase().trim();
      const matched = surveyFilters.genders.some(
        (g) => g.toString().toLowerCase().trim() === userGender,
      );
      console.log(
        `🔍 Gender: User=${userGender}, Filters=${JSON.stringify(surveyFilters.genders)}, Matched=${matched}`
      );
      if (!matched) return false;
    }

    // AGE FILTER
    if (
      surveyFilters.ages &&
      Array.isArray(surveyFilters.ages) &&
      surveyFilters.ages.length > 0
    ) {
      if (userProfile.age === null || userProfile.age === undefined) {
        console.log("❌ Age: No user age");
        return false;
      }

      const userAge = Number(userProfile.age);
      console.log(`🔍 Age: User age = ${userAge}`);

      const matched = surveyFilters.ages.some((ageRange) => {
        if (typeof ageRange === "string") {
          if (ageRange.includes("-")) {
            const [minAge, maxAge] = ageRange.split("-").map(Number);
            const isMatch = userAge >= minAge && userAge <= maxAge;
            console.log(
              `   Range ${ageRange}: ${minAge}-${maxAge}, User=${userAge}, Match=${isMatch}`
            );
            return isMatch;
          } else if (ageRange === "65+") {
            const isMatch = userAge >= 65;
            console.log(`   Range 65+: User=${userAge}, Match=${isMatch}`);
            return isMatch;
          }
        }
        return false;
      });

      if (!matched) return false;
    }

    // MARITAL STATUS FILTER
    if (
      surveyFilters.marital_statuses &&
      Array.isArray(surveyFilters.marital_statuses) &&
      surveyFilters.marital_statuses.length > 0
    ) {
      if (!userProfile.marital_status) {
        console.log("❌ Marital: No user status");
        return false;
      }

      const userStatus = userProfile.marital_status?.toString().toLowerCase().trim();
      const matched = surveyFilters.marital_statuses.some(
        (s) => s.toString().toLowerCase().trim() === userStatus,
      );
      console.log(
        `🔍 Marital: User=${userStatus}, Filters=${JSON.stringify(surveyFilters.marital_statuses)}, Matched=${matched}`
      );
      if (!matched) return false;
    }

    // LOCATION FILTER
    if (
      surveyFilters.locations &&
      Array.isArray(surveyFilters.locations) &&
      surveyFilters.locations.length > 0
    ) {
      if (!userProfile.city) {
        console.log("❌ Location: No user city");
        return false;
      }

      const userCity = userProfile.city?.toString().toLowerCase().trim();
      const matched = surveyFilters.locations.some(
        (l) => userCity.includes(l.toString().toLowerCase().trim()),
      );
      console.log(
        `🔍 Location: User=${userCity}, Filters=${JSON.stringify(surveyFilters.locations)}, Matched=${matched}`
      );
      if (!matched) return false;
    }

    // EDUCATION FILTER
    if (
      surveyFilters.educations &&
      Array.isArray(surveyFilters.educations) &&
      surveyFilters.educations.length > 0
    ) {
      if (!userProfile.education) {
        console.log("❌ Education: No user education");
        return false;
      }

      const userEdu = userProfile.education?.toString().toLowerCase().trim();
      const matched = surveyFilters.educations.some(
        (e) => e.toString().toLowerCase().trim() === userEdu,
      );
      console.log(
        `🔍 Education: User=${userEdu}, Filters=${JSON.stringify(surveyFilters.educations)}, Matched=${matched}`
      );
      if (!matched) return false;
    }

    // PROFESSION FILTER
    if (
      surveyFilters.professions &&
      Array.isArray(surveyFilters.professions) &&
      surveyFilters.professions.length > 0
    ) {
      if (!userProfile.profession) {
        console.log("❌ Profession: No user profession");
        return false;
      }

      const userProf = userProfile.profession?.toString().toLowerCase().trim();
      const matched = surveyFilters.professions.some(
        (p) => p.toString().toLowerCase().trim() === userProf,
      );
      console.log(
        `🔍 Profession: User=${userProf}, Filters=${JSON.stringify(surveyFilters.professions)}, Matched=${matched}`
      );
      if (!matched) return false;
    }

    // SALARY FILTER
    if (
      surveyFilters.salaries &&
      Array.isArray(surveyFilters.salaries) &&
      surveyFilters.salaries.length > 0
    ) {
      if (!userProfile.monthly_income && userProfile.monthly_income !== 0) {
        console.log("❌ Salary: No user income");
        return false;
      }

      const userSalary = Number(userProfile.monthly_income);
      console.log(`💰 User salary: ${userSalary}`);

      const matched = surveyFilters.salaries.some((range) => {
        if (typeof range === "string" && range === "500K+") {
          const isMatch = userSalary >= 500000;
          console.log(`   Range 500K+: User=${userSalary}, Match=${isMatch}`);
          return isMatch;
        }
        const match = range.match(/(\d+)[kK]?\s*-\s*(\d+)[kK]?/);
        if (match) {
          const minSalary = Number(match[1]) * 1000;
          const maxSalary = Number(match[2]) * 1000;
          const isMatch = userSalary >= minSalary && userSalary <= maxSalary;
          console.log(
            `   Range ${range}: ${minSalary}-${maxSalary}, User=${userSalary}, Match=${isMatch}`
          );
          return isMatch;
        }
        return false;
      });

      if (!matched) return false;
    }

    // INTERESTS FILTER
    if (
      surveyFilters.interests &&
      Array.isArray(surveyFilters.interests) &&
      surveyFilters.interests.length > 0
    ) {
      console.log("🎯 Checking interests filter...");
      console.log("🎯 User interests from profile:", JSON.stringify(userProfile.interests));
      console.log("🎯 Filter interests:", JSON.stringify(surveyFilters.interests));

      const userInterests = userProfile.interests || {};

      const categoryToDbKey = {
        "Arts & Culture": "art",
        "Arts": "art",
        "Sports": "sports",
        "Reading": "reading",
        "Travelling": "travel",
        "Travel": "travel",
        "Digital": "digital",
        "Food & Dining": "food",
        "Food": "food",
        "Fitness & Wellness": "fitness",
        "Fitness": "fitness",
        "Nature & Outdoors": "nature",
        "Nature": "nature",
        "Music": "music",
        "Technology": "technology"
      };

      const dbKeyToDisplay = {
        "art": "Arts & Culture",
        "sports": "Sports",
        "reading": "Reading",
        "travel": "Travelling",
        "digital": "Digital",
        "food": "Food & Dining",
        "fitness": "Fitness & Wellness",
        "nature": "Nature & Outdoors",
        "music": "Music",
        "technology": "Technology"
      };

      const userInterestStrings = [];

      Object.entries(userInterests).forEach(([dbCategory, subCategories]) => {
        if (Array.isArray(subCategories)) {
          subCategories.forEach(sub => {
            const displayCategory = dbKeyToDisplay[dbCategory] ||
              dbCategory.charAt(0).toUpperCase() + dbCategory.slice(1);

            userInterestStrings.push(`${displayCategory} - ${sub}`);
            console.log(`🎯 User interest: "${displayCategory} - ${sub}"`);
          });
        }
      });

      console.log("🎯 User interest strings:", userInterestStrings);

      let matched = false;
      for (const filterInterest of surveyFilters.interests) {
        console.log(`🎯 Checking filter: "${filterInterest}"`);

        // 1. Direct string match
        if (userInterestStrings.includes(filterInterest)) {
          console.log(`🎯 ✅ MATCH found (direct): "${filterInterest}"`);
          matched = true;
          break;
        }

        // 2. Mapped Match (Subcategory)
        const filterParts = filterInterest.split(' - ');
        if (filterParts.length === 2) {
          const [filterCategory, filterSub] = filterParts;
          const dbCategory = categoryToDbKey[filterCategory];

          if (dbCategory && userInterests[dbCategory]?.includes(filterSub)) {
            console.log(`🎯 ✅ MATCH found (mapped): ${dbCategory} - ${filterSub}`);
            matched = true;
            break;
          }
        }

        // 3. Case Insensitive String Match
        const filterLower = filterInterest.toLowerCase();
        for (const userInterest of userInterestStrings) {
          if (userInterest.toLowerCase() === filterLower) {
            console.log(`🎯 ✅ MATCH found (case-insensitive): "${userInterest}" == "${filterInterest}"`);
            matched = true;
            break;
          }
        }
        if (matched) break;

        // 4. Main Category Match (e.g. filter is "Sports", matching any user sports subcategory)
        const dbCategory = categoryToDbKey[filterInterest] || filterLower;
        if (userInterests[dbCategory] && Array.isArray(userInterests[dbCategory]) && userInterests[dbCategory].length > 0) {
          console.log(`🎯 ✅ MATCH found (main category): User has interests in ${dbCategory}`);
          matched = true;
          break;
        }

        // 5. Partial String Match (e.g. filter is "Sports", matching user string "Sports - Cricket")
        for (const userInterest of userInterestStrings) {
          if (userInterest.toLowerCase().startsWith(filterLower + " - ")) {
            console.log(`🎯 ✅ MATCH found (partial): "${userInterest}" starts with "${filterInterest}"`);
            matched = true;
            break;
          }
        }
        if (matched) break;
      }

      console.log(`🎯 Interests matched: ${matched}`);
      if (!matched) {
        console.log("❌ No matching interests found");
        return false;
      }
    }

    console.log("✅ All filters passed!");
    return true;

  } catch (error) {
    console.error("Error checking demographic filters:", error);
    return true;
  }
};

const SurveyUnlockModal = ({ visible, onClose }) => {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={modalStyles.modalOverlay}>
        <View style={modalStyles.surveyModalContent}>
          <View style={modalStyles.surveyIconCircle}>
            <MaterialIcons name="description" size={35} color="#fff" />
          </View>
          <Text style={modalStyles.surveyModalMessage}>
            Your completed profile has unlocked new{" "}
            <Text style={modalStyles.surveyModalHighlightBold}>
              paid surveys
            </Text>
            .{"\n"}
            Complete them to{" "}
            <Text style={modalStyles.surveyModalHighlight}>
              start earning more
            </Text>
            .
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={modalStyles.surveyModalButtonContainer}
          >
            <LinearGradient
              colors={["#FF7E1D", "#FFD464"]}
              style={modalStyles.surveyModalButtonGradient}
            >
              <Text style={modalStyles.surveyModalButtonText}>Got it!</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const RoleSwitchWelcomeModal = ({ visible, onClose, fromRole, toRole }) => {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={roleSwitchStyles.modalOverlay}>
        <View style={roleSwitchStyles.modalContent}>
          <View style={roleSwitchStyles.iconCircle}>
            <MaterialCommunityIcons
              name="swap-horizontal"
              size={40}
              color="#fff"
            />
          </View>

          <Text style={roleSwitchStyles.modalTitle}>
            Switched to {toRole === "creator" ? "Creator" : "Filler"} Mode
          </Text>

          <Text style={roleSwitchStyles.modalMessage}>
            {toRole === "creator"
              ? "You can now create and manage surveys. Your profile data will be used for survey targeting."
              : "You can now participate in surveys. Available surveys will be filtered based on your profile."}
          </Text>

          <TouchableOpacity onPress={onClose} style={roleSwitchStyles.okButton}>
            <LinearGradient
              colors={["#FF7E1D", "#FFD464"]}
              style={roleSwitchStyles.okButtonGradient}
            >
              <Text style={roleSwitchStyles.okButtonText}>Got it!</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Payment Success Modal
const PaymentSuccessModal = ({ visible, onClose, amount }) => {
  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={paymentModalStyles.modalOverlay}>
        <View style={paymentModalStyles.modalContent}>
          <View style={paymentModalStyles.iconCircle}>
            <MaterialIcons
              name="account-balance-wallet"
              size={35}
              color="#fff"
            />
          </View>
          <Text style={paymentModalStyles.modalTitle}>Payment Received!</Text>
          <Text style={paymentModalStyles.modalAmount}>
            PKR {amount.toFixed(2)}
          </Text>
          <Text style={paymentModalStyles.modalMessage}>
            Amount has been added to your wallet successfully.
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={paymentModalStyles.okButton}
          >
            <LinearGradient
              colors={["#FF7E1D", "#FFD464"]}
              style={paymentModalStyles.okButtonGradient}
            >
              <Text style={paymentModalStyles.okButtonText}>Great!</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Green Profile Card Component
const GreenProfileCompletionCard = ({
  isProfileComplete,
  showGreenCard,
  navigation,
  onManualClose,
}) => {
  if (!isProfileComplete || !showGreenCard) {
    return null;
  }

  return (
    <View style={[styles.card, styles.greenProfileCard]}>
      <View style={styles.cardHeader}>
        <LinearGradient
          colors={["#38C172", "#69e09d"]}
          style={styles.iconGradientContainer}
        >
          <MaterialIcons name="lock-open" size={28} color="#fff" />
        </LinearGradient>

        <View style={styles.cardContent}>
          <Text style={styles.greenCardTitle}>Profile Verified ✅</Text>
          <Text style={styles.greenCardDescription}>
            Your profile is complete and verified. You can now access all
            surveys!
          </Text>
        </View>

        <TouchableOpacity
          onPress={onManualClose}
          style={styles.closeButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <MaterialIcons name="close" size={20} color="#38C172" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const RegularProfileCard = ({ isProfileComplete, navigation }) => {
  if (isProfileComplete) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.card, styles.incompleteProfileCard]}
      onPress={() => navigation.navigate("ProfileCompletionScreen")}
      activeOpacity={0.8}
    >
      <View style={styles.cardHeader}>
        <LinearGradient
          colors={["#FF7E1D", "#FFD464"]}
          style={styles.iconGradientContainer}
        >
          <MaterialIcons name="person" size={28} color="#fff" />
        </LinearGradient>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>Complete Your Profile</Text>
          <Text style={styles.cardDescription}>
            Complete your profile to unlock surveys and start earning.
          </Text>
        </View>

        <LinearGradient
          colors={["#FF7E1D", "#FFD464"]}
          style={styles.solidCardButton}
        >
          <Text style={styles.cardButtonText}>+ PKR 50</Text>
        </LinearGradient>
      </View>
    </TouchableOpacity>
  );
};

const getCategoryColor = (category) => {
  const colors = {
    "Customer Feedback": "#FF6B6B",
    "Market Research": "#4ECDC4",
    "Employee Satisfaction": "#45B7D1",
    "Product Feedback": "#96CEB4",
    "Academic Research": "#FFEAA7",
    "Event Feedback": "#DDA0DD",
    "Healthcare Survey": "#98D8C8",
    "User Experience": "#F7DC6F",
    "Brand Awareness": "#BB8FCE",
    "Social Research": "#85C1E9",
  };
  return colors[category] || "#FF7E1D";
};

const parseJsonColumn = (value, fallback) => {
  if (!value && value !== 0) {
    return fallback;
  }

  if (Array.isArray(value) || typeof value === "object") {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed ?? fallback;
    } catch (error) {
      console.warn("Failed to parse JSON column:", error);
      return fallback;
    }
  }

  return fallback;
};

const parseSurveyQuestions = (rawQuestions) => {
  const parsed = parseJsonColumn(rawQuestions, []);
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && typeof parsed === "object") {
    return Object.values(parsed);
  }
  return [];
};

const parseDemographicFilters = (rawFilters) => {
  const parsed = parseJsonColumn(rawFilters, {});
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed;
  }
  return {};
};

// ✅ FIXED: Per filler payment calculation with correct column names
const calculatePerFillerPayment = (survey) => {
  try {
    // Use snake_case column names as they come from database
    const totalPrice = Number(survey?.price) || 0;
    const totalResponsesNeeded = Number(survey?.total_responses) || 100;

    console.log(`💰 Calculating payment for survey:`, {
      title: survey?.title,
      price: totalPrice,
      total_responses: totalResponsesNeeded
    });

    if (totalResponsesNeeded === 0) return 0;

    const paymentPerResponse = totalPrice / totalResponsesNeeded;
    const roundedPayment = Math.round(paymentPerResponse * 100) / 100;

    console.log(`💰 Per filler payment: ${roundedPayment}`);
    return roundedPayment;

  } catch (error) {
    console.error("Error calculating per filler payment:", error);
    return 0;
  }
};

// Skeleton Loader Component
const SurveyCardSkeleton = () => (
  <View style={[styles.surveyCard, styles.skeletonCard]}>
    <View style={styles.cardHeader}>
      <View style={[styles.skeletonIcon, { marginRight: 10 }]} />
      <View style={styles.cardContent}>
        <View style={[styles.skeletonTitle, { width: '60%' }]} />
        <View style={[styles.skeletonBadge, { width: '40%', marginTop: 8 }]} />
      </View>
    </View>
    <View style={[styles.skeletonText, { width: '90%', marginTop: 10 }]} />
    <View style={[styles.skeletonText, { width: '70%', marginTop: 5 }]} />
    <View style={[styles.skeletonProgress, { marginTop: 15 }]} />
  </View>
);

// AvailableSurveyCard component
const AvailableSurveyCard = ({
  survey,
  onPress,
  completed,
  allowViewing = false,
  userProfile,
  onMismatchClick,
  isLoading,
}) => {
  if (isLoading) {
    return <SurveyCardSkeleton />;
  }

  console.log(`\n🎯 Survey: ${survey.title}`);
  console.log("📊 Survey Filters:", JSON.stringify(survey.demographicFilters));
  console.log("👤 User Profile:", JSON.stringify(userProfile));

  const matchesDemographics = checkDemographicFilters(
    userProfile,
    survey.demographicFilters || {},
  );
  console.log(`✅ Matches: ${matchesDemographics}`);

  const cardGradientColors = completed
    ? ["#38C172", "#69e09d"]
    : ["#FF7E1D", "#FFD464"];
  const cardIcon = completed ? "check-circle" : "description";

  const cardBorderColor = completed
    ? "#38C172"
    : matchesDemographics
      ? "#FF7E1D"
      : "#CCCCCC";
  const cardBackgroundColor = completed
    ? "#38C17224"
    : matchesDemographics
      ? "#F6B93B24"
      : "#F5F5F5";
  const cardDisabled = completed && !allowViewing;

  const isGrayedOut = !matchesDemographics && !completed;
  console.log(`⚪ Grayed Out: ${isGrayedOut}`);

  // ✅ Calculate per filler payment using fixed function
  const perFillerPayment = calculatePerFillerPayment(survey);

  let surveyDescription =
    survey.description || "Complete this survey and earn rewards";
  if (completed) {
    surveyDescription = "You have completed this survey. Thank you!";
  } else if (isGrayedOut) {
    surveyDescription = "This survey is not available for your profile";
  }

  // Use snake_case property names
  const progressPercentage =
    survey.total_responses > 0
      ? (survey.responsesCollected / survey.total_responses) * 100
      : 0;

  const handleCardPress = () => {
    if (completed && allowViewing) {
      onPress();
    } else if (!completed && matchesDemographics) {
      onPress();
    } else if (isGrayedOut) {
      onMismatchClick();
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.surveyCard,
        {
          backgroundColor: cardBackgroundColor,
          borderColor: cardBorderColor,
          opacity: isGrayedOut ? 0.7 : 1,
        },
      ]}
      onPress={handleCardPress}
      disabled={cardDisabled}
      activeOpacity={cardDisabled || isGrayedOut ? 1 : 0.8}
    >
      {/* Card Header with Icon and Title */}
      <View style={styles.cardHeader}>
        <LinearGradient
          colors={isGrayedOut ? ["#999999", "#CCCCCC"] : cardGradientColors}
          style={styles.iconGradientContainer}
        >
          <MaterialIcons
            name={isGrayedOut ? "lock" : cardIcon}
            size={24}
            color="#fff"
          />
        </LinearGradient>

        <View style={styles.cardContent}>
          <Text
            style={[styles.cardTitle, isGrayedOut && { color: "#999" }]}
            numberOfLines={1}
          >
            {survey.title}
          </Text>

          {/* Only Category Badge */}
          <View style={styles.badgesRow}>
            <View
              style={[
                styles.categoryBadge,
                {
                  backgroundColor: isGrayedOut
                    ? "#CCCCCC"
                    : getCategoryColor(survey.category),
                },
              ]}
            >
              <Text style={styles.categoryBadgeText}>
                {survey.category || "General"}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Survey Description */}
      <Text
        style={[styles.cardDescription, isGrayedOut && { color: "#999" }]}
        numberOfLines={2}
      >
        {surveyDescription}
      </Text>

      {/* Progress Bar - using snake_case property */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.min(progressPercentage, 100)}%`,
                backgroundColor:
                  progressPercentage >= 100
                    ? "#4CAF50"
                    : isGrayedOut
                      ? "#CCCCCC"
                      : "#FF7E1D",
              },
            ]}
          />
        </View>
        <Text style={[styles.progressText, isGrayedOut && { color: "#999" }]}>
          {survey.responsesCollected}/{survey.total_responses} responses
        </Text>
      </View>

      {/* Card Footer with Start Button and Price Button */}
      <View style={styles.cardFooter}>
        {completed ? (
          // Completed State
          allowViewing ? (
            <TouchableOpacity style={styles.actionButton} onPress={onPress}>
              <LinearGradient
                colors={["#4CAF50", "#2E7D32"]}
                style={styles.actionButtonGradient}
              >
                <MaterialIcons name="visibility" size={16} color="#fff" />
                <Text style={styles.actionButtonText}>View Answers</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={[styles.actionButton, { backgroundColor: "#38C172" }]}>
              <MaterialIcons name="check" size={16} color="#fff" />
              <Text style={styles.actionButtonText}>Completed</Text>
            </View>
          )
        ) : isGrayedOut ? (
          // Not Available State
          <View style={[styles.actionButton, { backgroundColor: "#CCCCCC" }]}>
            <MaterialIcons name="lock" size={16} color="#fff" />
            <Text style={styles.actionButtonText}>Not Available</Text>
          </View>
        ) : (
          // Available State - Start Button (Left) + Price Button (Right)
          <View style={styles.footerRow}>
            {/* Start Button - Left Side */}
            <TouchableOpacity style={styles.actionButton} onPress={onPress}>
              <LinearGradient
                colors={["#FF7E1D", "#FFD464"]}
                style={styles.actionButtonGradient}
              >
                <MaterialIcons name="play-arrow" size={16} color="#fff" />
                <Text style={styles.actionButtonText}>Start</Text>
              </LinearGradient>
            </TouchableOpacity>

            {/* Price Button - Right Side */}
            <LinearGradient
              colors={["#4CAF50", "#2E7D32"]}
              style={styles.priceButton}
            >
              <MaterialIcons name="account-balance-wallet" size={14} color="#fff" />
              <Text style={styles.priceButtonText}>
                PKR {perFillerPayment.toFixed(2)}
              </Text>
            </LinearGradient>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const TabItem = ({ iconName, label, isCurrent, onPress }) => (
  <TouchableOpacity style={styles.tabItem} onPress={onPress}>
    <MaterialCommunityIcons
      name={iconName}
      size={26}
      color={isCurrent ? "#fff" : "rgba(255, 255, 255, 0.6)"}
    />
    <Text
      style={[
        styles.tabLabel,
        { color: isCurrent ? "#fff" : "rgba(255, 255, 255, 0.6)" },
      ]}
    >
      {label}
    </Text>
  </TouchableOpacity>
);

const FillerDashboardScreen = ({ navigation, route }) => {
  const [walletBalance, setWalletBalance] = useState(0);
  const [isProfileComplete, setIsProfileComplete] = useState(false);
  const [isSurveyUnlockModalVisible, setIsSurveyUnlockModalVisible] =
    useState(false);
  const [availableSurveys, setAvailableSurveys] = useState([]);
  const [completedSurveyIds, setCompletedSurveyIds] = useState(new Set());
  const [completedResponsesMap, setCompletedResponsesMap] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState("");
  const [userProfile, setUserProfile] = useState(null);
  const [error, setError] = useState(null);

  const [showGreenProfileCard, setShowGreenProfileCard] = useState(false);
  const [hasShownGreenCard, setHasShownGreenCard] = useState(false);
  const greenCardTimerRef = useRef(null);

  const [surveyTab, setSurveyTab] = useState("available");
  const [showRoleSwitchModal, setShowRoleSwitchModal] = useState(false);
  const [switchedFrom, setSwitchedFrom] = useState("");

  const [showPaymentSuccessModal, setShowPaymentSuccessModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);

  const [showMismatchModal, setShowMismatchModal] = useState(false);
  const [mismatchFilters, setMismatchFilters] = useState({});

  const [loadingSurveyIds, setLoadingSurveyIds] = useState({});

  const checkGreenCardStatus = useCallback(async () => {
    try {
      const hasShown = await AsyncStorage.getItem(GREEN_CARD_SHOWN_KEY);
      console.log("🟢 Green card shown status:", hasShown);

      if (hasShown === "true") {
        setHasShownGreenCard(true);
        setShowGreenProfileCard(false);
        console.log("🟢 Green card already shown, keeping hidden");
        return true;
      }

      setHasShownGreenCard(false);
      console.log("🟢 Green card not shown yet");
      return false;
    } catch (error) {
      console.error("Error checking green card status:", error);
      setHasShownGreenCard(false);
      return false;
    }
  }, []);

  const showTemporaryGreenCard = useCallback(async () => {
    try {
      console.log("🟢 Attempting to show green card...");

      const hasShown = await AsyncStorage.getItem(GREEN_CARD_SHOWN_KEY);

      if (hasShown === "true") {
        console.log("🟢 Green card already shown (double-check), skipping");
        setHasShownGreenCard(true);
        setShowGreenProfileCard(false);
        return;
      }

      console.log("🟢 ✅ Showing green card for 30 seconds");
      setShowGreenProfileCard(true);

      await AsyncStorage.setItem(GREEN_CARD_SHOWN_KEY, "true");
      setHasShownGreenCard(true);
      await AsyncStorage.setItem(PROFILE_CHECKED_KEY, "true");

      if (greenCardTimerRef.current) {
        clearTimeout(greenCardTimerRef.current);
      }

      greenCardTimerRef.current = setTimeout(() => {
        console.log("🟢 Auto-hiding green card after 30 seconds");
        setShowGreenProfileCard(false);
      }, 30000);
    } catch (error) {
      console.error("Error in showTemporaryGreenCard:", error);
    }
  }, []);

  const checkProfileCompleteness = useCallback(async (profile) => {
    const requiredFieldsForFiller = [
      "full_name",
      "gender",
      "date_of_birth",
      "marital_status",
      "mobile_number",
      "cnic_number",
      "education",
      "profession",
    ];

    const filledFields = requiredFieldsForFiller.filter(
      (field) => profile[field] && profile[field].toString().trim() !== "",
    );

    return filledFields.length === requiredFieldsForFiller.length;
  }, []);

  const fetchUserProfile = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        return null;
      }

      const response = await fetch(
        `${USER_PROFILES_URL}?user_id=eq.${session.user.id}&select=*`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();

      if (data && data.length > 0) {
        const profile = data[0];

        if (profile.full_name && profile.full_name.trim() !== "") {
          const firstName = profile.full_name.split(" ")[0];
          setUserName(firstName);
        } else {
          const authName = session.user.user_metadata?.full_name;
          if (authName) {
            const firstName = authName.split(" ")[0];
            setUserName(firstName);
          } else {
            setUserName("User");
          }
        }

        const age = calculateAge(profile.date_of_birth);

        const isProfileComplete = await checkProfileCompleteness(profile);
        setIsProfileComplete(isProfileComplete);

        if (isProfileComplete) {
          const userRole = session.user.user_metadata?.user_role || "filler";
          const hasShown = await AsyncStorage.getItem(GREEN_CARD_SHOWN_KEY);
          const profileChecked =
            await AsyncStorage.getItem(PROFILE_CHECKED_KEY);

          console.log("🟢 Conditions for green card:", {
            isProfileComplete,
            userRole,
            hasShown,
            profileChecked,
          });
        }

        const userProfileData = {
          gender: profile.gender,
          age: age,
          education: profile.education,
          profession: profile.profession,
          marital_status: profile.marital_status,
          city: profile.location_coords || profile.city,
          monthly_income: profile.monthly_income,
          interests: profile.hobbies_data || {},
        };

        setUserProfile(userProfileData);
        return { profile: userProfileData, isComplete: isProfileComplete };
      }

      return null;
    } catch (error) {
      console.error("❌ Error fetching user profile:", error);
      return null;
    }
  }, [checkProfileCompleteness]);

  const checkAndShowGreenCard = useCallback(async () => {
    try {
      console.log("🟢 Checking if green card should be shown...");

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const userRole = session.user.user_metadata?.user_role || "filler";
      if (userRole !== "filler") return;

      const hasShown = await AsyncStorage.getItem(GREEN_CARD_SHOWN_KEY);
      const profileChecked = await AsyncStorage.getItem(PROFILE_CHECKED_KEY);

      console.log("🟢 Status check:", { hasShown, profileChecked });

      if (hasShown === "true" || profileChecked === "true") {
        console.log("🟢 Already shown or checked, skipping");
        return;
      }

      const response = await fetch(
        `${USER_PROFILES_URL}?user_id=eq.${session.user.id}&select=*`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) return;

      const data = await response.json();
      if (data && data.length > 0) {
        const profile = data[0];
        const isProfileComplete = await checkProfileCompleteness(profile);

        if (isProfileComplete) {
          console.log("🟢 Profile complete, showing green card");
          await showTemporaryGreenCard();
        } else {
          console.log("🟢 Profile not complete yet");
          await AsyncStorage.setItem(PROFILE_CHECKED_KEY, "true");
        }
      }
    } catch (error) {
      console.error("Error checking green card:", error);
    }
  }, [checkProfileCompleteness, showTemporaryGreenCard]);

  const fetchCompletedSurveys = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session)
        return { ids: new Set(), responses: new Map(), totalReward: 0 };

      const response = await fetch(
        `${SURVEY_RESPONSES_URL}?user_id=eq.${session.user.id}&select=survey_id,response_data,reward_amount`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        const data = await response.json();
        const completedIds = new Set();
        const responsesMap = new Map();
        let totalReward = 0;

        data.forEach((item) => {
          const surveyId = item?.survey_id ? item.survey_id.toString() : null;
          if (surveyId) {
            completedIds.add(surveyId);
            const parsedResponse = parseJsonColumn(item?.response_data, []);
            responsesMap.set(surveyId, parsedResponse);
          }

          const rewardAmount = Number(item?.reward_amount) || 0;
          totalReward += rewardAmount;
        });

        return { ids: completedIds, responses: responsesMap, totalReward };
      } else {
        return { ids: new Set(), responses: new Map(), totalReward: 0 };
      }
    } catch (error) {
      console.error("❌ Error fetching completed surveys:", error);
      return { ids: new Set(), responses: new Map(), totalReward: 0 };
    }
  }, []);

  const fetchAvailableSurveys = useCallback(async (userProfileData) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return [];

      const token = session.access_token;

      const surveysResponse = await fetch(
        `${SURVEYS_URL}?select=id,title,description,category,price,responses_collected,total_responses,created_at,is_public_form,questions,demographic_filters,user_id,plan,plan_name&status=eq.published&order=created_at.desc`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (!surveysResponse.ok) {
        return [];
      }

      let surveys = await surveysResponse.json();

      return surveys.map((survey) => {
        const parsedQuestions = parseSurveyQuestions(survey.questions);
        const parsedFilters = parseDemographicFilters(
          survey.demographic_filters,
        );

        return {
          id: survey.id.toString(),
          title: survey.title || "Untitled Survey",
          description: survey.description || "No description provided",
          category: survey.category || "General",
          price: survey.price || 0,
          responsesCollected: survey.responses_collected || 0,
          total_responses: survey.total_responses || 100, // ✅ snake_case to match database
          createdAt: survey.created_at || new Date().toISOString(),
          isPublicForm: survey.is_public_form || false,
          status: "published",
          questions: parsedQuestions,
          demographicFilters: parsedFilters,
          user_id: survey.user_id,
          plan: survey.plan || "basic",
          planName: survey.plan_name || "Basic Plan",
        };
      });
    } catch (error) {
      console.error("❌ Error fetching available surveys:", error);
      return [];
    }
  }, []);

  const fetchWalletBalance = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return 0;

      const response = await fetch(
        `${USER_PROFILES_URL}?user_id=eq.${session.user.id}&select=wallet_balance`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.ok) {
        const data = await response.json();
        if (data && data.length > 0) {
          return data[0].wallet_balance || 0;
        }
      }
      return 0;
    } catch (error) {
      console.error("❌ Error fetching wallet balance:", error);
      return 0;
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    await loadDashboardData();
    setRefreshing(false);
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setLoading(false);
        return;
      }

      const [walletBal, userProfileResult, completedSurveysResult] = await Promise.all([
        fetchWalletBalance(),
        fetchUserProfile(),
        fetchCompletedSurveys()
      ]);

      setWalletBalance(walletBal);

      if (userProfileResult) {
        const availableSurveysData = await fetchAvailableSurveys(
          userProfileResult.profile,
        );
        setAvailableSurveys(availableSurveysData);
      }

      if (completedSurveysResult) {
        setCompletedSurveyIds(completedSurveysResult.ids || new Set());
        setCompletedResponsesMap(completedSurveysResult.responses || new Map());
      }
    } catch (error) {
      console.error("❌ Error loading dashboard:", error);
      setError("Failed to load dashboard. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [
    fetchUserProfile,
    fetchCompletedSurveys,
    fetchAvailableSurveys,
    fetchWalletBalance,
  ]);

  useEffect(() => {
    console.log("🟢 FillerDashboard mounted");

    const initializeDashboard = async () => {
      try {
        await checkGreenCardStatus();
        await checkAndShowGreenCard();
        await loadDashboardData();
        console.log("🟢 Dashboard initialization complete");
      } catch (error) {
        console.error("Error initializing dashboard:", error);
        setError("Failed to initialize dashboard. Please restart the app.");
      }
    };

    initializeDashboard();

    return () => {
      console.log("🟢 FillerDashboard unmounting");
      if (greenCardTimerRef.current) {
        clearTimeout(greenCardTimerRef.current);
        greenCardTimerRef.current = null;
      }
    };
  }, []);

  const handlePaymentSuccess = (amount) => {
    setPaymentAmount(amount);
    setShowPaymentSuccessModal(true);
    fetchWalletBalance().then((balance) => setWalletBalance(balance));
  };

  useEffect(() => {
    const {
      awardedAmount,
      isProfileComplete: profileCompleteStatus,
      showSurveyUnlockPopup,
      showGreenProfileCard: showGreenCard,
      refreshKey,
      defaultSurveyTab,
      successSurveyTitle,
      switchedFromCreator,
      isProfileComplete,
      showPaymentSuccess,
    } = route.params || {};

    let needsParamClear = false;

    if (profileCompleteStatus !== undefined) {
      setIsProfileComplete(profileCompleteStatus);
    }

    if (awardedAmount > 0) {
      loadDashboardData();
      needsParamClear = true;
    }

    if (showSurveyUnlockPopup) {
      setIsSurveyUnlockModalVisible(true);
      needsParamClear = true;
    }

    if (showGreenCard && !hasShownGreenCard) {
      showTemporaryGreenCard();
      needsParamClear = true;
    }

    if (defaultSurveyTab) {
      setSurveyTab(defaultSurveyTab);
      needsParamClear = true;
    }

    if (refreshKey) {
      loadDashboardData();
      needsParamClear = true;
    }

    if (successSurveyTitle) {
      needsParamClear = true;
    }

    if (switchedFromCreator) {
      setSwitchedFrom("creator");
      setShowRoleSwitchModal(true);

      if (isProfileComplete) {
        Alert.alert(
          "Welcome to Filler Mode!",
          "Your profile is already complete. You can now participate in surveys matching your profile.",
          [{ text: "OK" }],
        );
      }
      needsParamClear = true;
    }

    if (showPaymentSuccess && awardedAmount > 0) {
      handlePaymentSuccess(awardedAmount);
      needsParamClear = true;
    }

    if (needsParamClear) {
      navigation.setParams({
        awardedAmount: undefined,
        showSurveyUnlockPopup: false,
        showGreenProfileCard: undefined,
        refreshKey: undefined,
        defaultSurveyTab: undefined,
        successSurveyTitle: undefined,
        switchedFromCreator: undefined,
        isProfileComplete: undefined,
        showPaymentSuccess: undefined,
      });
    }
  }, [
    route.params,
    navigation,
    hasShownGreenCard,
    loadDashboardData,
    showTemporaryGreenCard,
  ]);

  const handleMismatchClick = (survey) => {
    const missingFilters = {};
    const filters = survey.demographicFilters || {};

    if (filters.genders && filters.genders.length > 0) {
      missingFilters.gender = filters.genders.join(" or ");
    }
    if (filters.ages && filters.ages.length > 0) {
      missingFilters.age = filters.ages.join(" or ");
    }
    if (filters.locations && filters.locations.length > 0) {
      missingFilters.location = filters.locations.join(" or ");
    }
    if (filters.professions && filters.professions.length > 0) {
      missingFilters.profession = filters.professions.join(" or ");
    }
    if (filters.educations && filters.educations.length > 0) {
      missingFilters.education = filters.educations.join(" or ");
    }
    if (filters.marital_statuses && filters.marital_statuses.length > 0) {
      missingFilters.marital_status = filters.marital_statuses.join(" or ");
    }
    if (filters.salaries && filters.salaries.length > 0) {
      missingFilters.salary = filters.salaries.join(" or ");
    }
    if (filters.interests && filters.interests.length > 0) {
      missingFilters.interests = filters.interests.join(" or ");
    }

    setMismatchFilters(missingFilters);
    setShowMismatchModal(true);
  };

  const handleSurveyClick = async (survey) => {
    if (completedSurveyIds.has(survey.id)) {
      Alert.alert(
        "Already Completed",
        "You have already completed this survey.",
      );
      return;
    }

    const matchesDemographics = checkDemographicFilters(
      userProfile,
      survey.demographicFilters || {},
    );

    if (!matchesDemographics) {
      handleMismatchClick(survey);
      return;
    }

    setLoadingSurveyIds(prev => ({ ...prev, [survey.id]: true }));

    try {
      navigation.navigate("ViewPublishedSurveyScreen", {
        surveyId: survey.id,
        survey: survey,
        mode: "fill",
      });
    } finally {
      setLoadingSurveyIds(prev => ({ ...prev, [survey.id]: false }));
    }
  };

  const handleViewSubmission = (survey) => {
    const savedResponses = completedResponsesMap.get(survey.id) || [];
    navigation.navigate("ViewPublishedSurveyScreen", {
      surveyId: survey.id,
      survey,
      mode: "view-submission",
      readonlyResponses: savedResponses,
    });
  };

  const renderContent = () => {
    if (error) {
      return (
        <View style={styles.errorContainer}>
          <MaterialIcons name="error-outline" size={60} color="#FF6B6B" />
          <Text style={styles.errorTitle}>Oops! Something went wrong</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity onPress={onRefresh} style={styles.retryButton}>
            <LinearGradient
              colors={["#FF7E1D", "#FFD464"]}
              style={styles.retryButtonGradient}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      );
    }

    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF7E1D" />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      );
    }

    const upcomingSurveys = availableSurveys.filter(
      (survey) => !completedSurveyIds.has(survey.id),
    );
    const filledSurveysList = availableSurveys.filter((survey) =>
      completedSurveyIds.has(survey.id),
    );
    const isAvailableTab = surveyTab === "available";
    const listToRender = isAvailableTab ? upcomingSurveys : filledSurveysList;

    const sectionTitleText = isAvailableTab
      ? "Available Surveys"
      : "Filled Surveys";

    return (
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#FF7E1D"]}
            tintColor="#FF7E1D"
          />
        }
      >
        <GreenProfileCompletionCard
          isProfileComplete={isProfileComplete}
          showGreenCard={showGreenProfileCard}
          navigation={navigation}
          onManualClose={() => {
            console.log("🟢 User manually closed green card");
            setShowGreenProfileCard(false);
          }}
        />

        <RegularProfileCard
          isProfileComplete={isProfileComplete}
          navigation={navigation}
        />

        {isProfileComplete ? (
          <>
            <View style={styles.tabSwitcher}>
              <TouchableOpacity
                style={[styles.tabChip, isAvailableTab && styles.tabChipActive]}
                onPress={() => setSurveyTab("available")}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabChipText,
                    isAvailableTab && styles.tabChipTextActive,
                  ]}
                >
                  Available
                </Text>
                <View
                  style={[
                    styles.tabChipCounter,
                    isAvailableTab && styles.tabChipCounterActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabChipCounterText,
                      isAvailableTab && styles.tabChipCounterTextActive,
                    ]}
                  >
                    {upcomingSurveys.length}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabChip,
                  !isAvailableTab && styles.tabChipActive,
                ]}
                onPress={() => setSurveyTab("filled")}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabChipText,
                    !isAvailableTab && styles.tabChipTextActive,
                  ]}
                >
                  Filled
                </Text>
                <View
                  style={[
                    styles.tabChipCounter,
                    !isAvailableTab && styles.tabChipCounterActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabChipCounterText,
                      !isAvailableTab && styles.tabChipCounterTextActive,
                    ]}
                  >
                    {filledSurveysList.length}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={24}
                color="#FF7E1D"
              />
              <Text style={styles.sectionTitle}>{sectionTitleText}</Text>
            </View>

            {listToRender.length > 0 ? (
              <>
                {listToRender.map((survey) => {
                  const isCompleted = completedSurveyIds.has(survey.id);
                  const allowViewing = !isAvailableTab && isCompleted;
                  const onPressHandler = allowViewing
                    ? () => handleViewSubmission(survey)
                    : () => handleSurveyClick(survey);

                  return (
                    <AvailableSurveyCard
                      key={survey.id}
                      survey={survey}
                      completed={isCompleted}
                      allowViewing={allowViewing}
                      onPress={onPressHandler}
                      userProfile={userProfile}
                      onMismatchClick={() => handleMismatchClick(survey)}
                      isLoading={loadingSurveyIds[survey.id]}
                    />
                  );
                })}
              </>
            ) : (
              <View style={styles.emptySurveysContainer}>
                <MaterialIcons
                  name={isAvailableTab ? "search-off" : "check-circle"}
                  size={50}
                  color="#ddd"
                />
                <Text style={styles.emptySurveysText}>
                  {isAvailableTab
                    ? "No surveys found"
                    : "No filled surveys yet"}
                </Text>
                <Text style={styles.emptySurveysSubtext}>
                  {isAvailableTab
                    ? "All surveys will appear here, but only matching ones can be started."
                    : "Completed surveys will appear here once you submit responses."}
                </Text>
                {isAvailableTab && (
                  <TouchableOpacity
                    style={styles.refreshButton}
                    onPress={onRefresh}
                  >
                    <MaterialIcons name="refresh" size={20} color="#FF7E1D" />
                    <Text style={styles.refreshButtonText}>Refresh</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        ) : (
          <View style={styles.surveysLockedContainer}>
            <MaterialIcons
              name="lock"
              size={40}
              color="#FF7E1D"
              style={styles.lockIcon}
            />
            <Text style={styles.surveysLockedTitle}>Complete Your Profile</Text>
            <Text style={styles.surveysLockedText}>
              Complete your profile to see and participate in surveys
            </Text>
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#FF7E1D", "#FFD464"]} style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.welcomeText}>
            {userName ? `Welcome, ${userName}` : "Welcome"}
          </Text>

          <TouchableOpacity
            style={styles.walletButton}
            onPress={() => navigation.navigate("WalletScreen")}
          >
            <MaterialIcons
              name="account-balance-wallet"
              size={20}
              color="#FF7E1D"
            />
            <Text style={styles.walletText}>
              PKR {walletBalance.toFixed(2)}
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {renderContent()}

      <LinearGradient colors={["#FF7E1D", "#FFD464"]} style={styles.bottomNav}>
        <TabItem
          iconName="clipboard-list-outline"
          label="Surveys"
          isCurrent={true}
          onPress={() => { }}
        />
        <TabItem
          iconName="wallet-outline"
          label="Wallet"
          isCurrent={false}
          onPress={() => navigation.navigate("WalletScreen")}
        />
        <TabItem
          iconName="account-circle-outline"
          label="Profile"
          isCurrent={false}
          onPress={() => navigation.navigate("ProfileViewScreen")}
        />
      </LinearGradient>

      <SurveyUnlockModal
        visible={isSurveyUnlockModalVisible}
        onClose={() => setIsSurveyUnlockModalVisible(false)}
      />

      <RoleSwitchWelcomeModal
        visible={showRoleSwitchModal}
        onClose={() => setShowRoleSwitchModal(false)}
        fromRole={switchedFrom}
        toRole="filler"
      />

      <PaymentSuccessModal
        visible={showPaymentSuccessModal}
        onClose={() => setShowPaymentSuccessModal(false)}
        amount={paymentAmount}
      />

      <ProfileMismatchModal
        visible={showMismatchModal}
        onClose={() => setShowMismatchModal(false)}
        missingFilters={mismatchFilters}
      />
    </View>
  );
};

// ==================== STYLES - BILKUL WAISE HI RAHA ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 15,
    paddingBottom: 50,
    borderBottomLeftRadius: 50,
    borderBottomRightRadius: 50,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  welcomeText: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    maxWidth: "60%",
  },
  walletButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  walletText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FF7E1D",
    marginLeft: 5,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
    marginBottom: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  retryButton: {
    borderRadius: 12,
    overflow: "hidden",
    width: 150,
  },
  retryButtonGradient: {
    paddingVertical: 12,
    alignItems: "center",
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  scrollContent: {
    paddingTop: 20,
    paddingHorizontal: 15,
    paddingBottom: 100,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginLeft: 10,
  },
  tabSwitcher: {
    flexDirection: "row",
    backgroundColor: "#FFF5EC",
    borderRadius: 16,
    padding: 6,
    borderWidth: 1,
    borderColor: "#FFE0BF",
    marginTop: 10,
    marginBottom: 10,
  },
  tabChip: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  tabChipActive: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#FFD19B",
    shadowColor: "#FF7E1D",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  tabChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#AA5A16",
  },
  tabChipTextActive: {
    color: "#FF7E1D",
  },
  tabChipCounter: {
    minWidth: 32,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFE3C7",
    paddingHorizontal: 8,
  },
  tabChipCounterActive: {
    backgroundColor: "#FF7E1D",
  },
  tabChipCounterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#C0762E",
  },
  tabChipCounterTextActive: {
    color: "#fff",
  },
  card: {
    borderWidth: 1.5,
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    marginLeft: 5,
    marginRight: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  surveyCard: {
    borderWidth: 1.5,
    borderRadius: 15,
    padding: 15,
    marginBottom: 15,
    marginLeft: 5,
    marginRight: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  skeletonCard: {
    backgroundColor: "#f0f0f0",
    borderColor: "#e0e0e0",
  },
  skeletonIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#e0e0e0",
  },
  skeletonTitle: {
    height: 20,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
  },
  skeletonBadge: {
    height: 24,
    backgroundColor: "#e0e0e0",
    borderRadius: 10,
  },
  skeletonText: {
    height: 16,
    backgroundColor: "#e0e0e0",
    borderRadius: 4,
    marginTop: 5,
  },
  skeletonProgress: {
    height: 20,
    backgroundColor: "#e0e0e0",
    borderRadius: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  greenProfileCard: {
    backgroundColor: "#38C17224",
    borderColor: "#38C172",
  },
  greenCardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  cardDescription: {
    fontSize: 13,
    color: "#666",
    marginBottom: 10,
    lineHeight: 18,
  },
  closeButton: {
    padding: 5,
    marginLeft: 10,
  },
  incompleteProfileCard: {
    backgroundColor: "#F6B93B24",
    borderColor: "#FF7E1D",
  },
  cardContent: {
    flex: 1,
    marginRight: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  cardDescription: {
    fontSize: 13,
    color: "#666",
    marginBottom: 10,
    lineHeight: 18,
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 3,
    flexWrap: 'wrap',
  },
  categoryBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#fff",
  },
  paymentBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FF7E1D",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  paymentBadgeText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#fff",
    marginLeft: 3,
  },
  infoButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    padding: 4,
  },
  iconGradientContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  progressContainer: {
    marginBottom: 10,
  },
  progressBar: {
    height: 6,
    backgroundColor: "#e0e0e0",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 5,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  progressText: {
    fontSize: 11,
    color: "#666",
  },
  cardFooter: {
    marginTop: 5,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  actionButton: {
    borderRadius: 15,
    overflow: "hidden",
  },
  actionButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  actionButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
    marginLeft: 5,
  },
  solidCardButton: {
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 15,
    height: 35,
    justifyContent: "center",
    alignItems: "center",
  },
  cardButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  paymentSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FFE0B2',
  },
  paymentSummaryText: {
    fontSize: 11,
    color: '#FF7E1D',
    marginLeft: 4,
    fontWeight: '500',
  },
  emptySurveysContainer: {
    alignItems: "center",
    paddingVertical: 40,
    backgroundColor: "#FFF9F0",
    borderRadius: 15,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#FFE4CC",
  },
  emptySurveysText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FF7E1D",
    marginTop: 15,
  },
  emptySurveysSubtext: {
    fontSize: 14,
    color: "#666",
    marginTop: 5,
    textAlign: "center",
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#FFD464",
    marginTop: 15,
  },
  refreshButtonText: {
    fontSize: 14,
    color: "#FF7E1D",
    fontWeight: "600",
    marginLeft: 8,
  },
  surveysLockedContainer: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: "#FFF9F0",
    borderRadius: 15,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#FFE4CC",
  },
  lockIcon: {
    marginBottom: 15,
  },
  surveysLockedTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  surveysLockedText: {
    fontSize: 16,
    color: "#FF7E1D",
    textAlign: "center",
    lineHeight: 24,
    fontStyle: "italic",
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    height: 80,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabItem: {
    alignItems: "center",
    padding: 10,
  },
  tabLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: "600",
  },
  priceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: '#4CAF50',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  priceButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
    marginLeft: 5,
  },
});

const modalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  surveyModalContent: {
    width: width * 0.85,
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 30,
    alignItems: "center",
  },
  mismatchModalContent: {
    width: width * 0.85,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  mismatchTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#333",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  mismatchSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
    textAlign: "center",
  },
  filtersList: {
    width: "100%",
    marginBottom: 24,
  },
  filterItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F8F8",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  filterText: {
    fontSize: 14,
    color: "#333",
    marginLeft: 12,
    flex: 1,
  },
  filterValue: {
    fontWeight: "700",
    color: "#FF7E1D",
  },
  mismatchButton: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
  },
  mismatchButtonGradient: {
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: 12,
  },
  mismatchButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  surveyIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#FF9933",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 25,
  },
  surveyModalMessage: {
    fontSize: 18,
    color: "#1C2A39",
    textAlign: "center",
    marginBottom: 30,
    lineHeight: 28,
    fontWeight: "500",
  },
  surveyModalHighlightBold: {
    fontWeight: "bold",
    color: "#1C2A39",
  },
  surveyModalHighlight: {
    fontWeight: "bold",
    color: "#FF7E1D",
  },
  surveyModalButtonContainer: {
    width: "100%",
  },
  surveyModalButtonGradient: {
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  surveyModalButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: "center",
    alignItems: "center",
  },
});

const roleSwitchStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: width * 0.85,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#FF7E1D",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 15,
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 25,
  },
  okButton: {
    width: "100%",
  },
  okButtonGradient: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  okButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});

const paymentModalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: width * 0.85,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
    textAlign: "center",
  },
  modalAmount: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#4CAF50",
    marginBottom: 10,
  },
  modalMessage: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 25,
  },
  okButton: {
    width: "100%",
  },
  okButtonGradient: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  okButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});

export default FillerDashboardScreen;