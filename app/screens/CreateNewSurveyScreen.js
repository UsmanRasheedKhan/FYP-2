import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Switch, 
  Modal, 
  Image, 
  Alert,
  Platform 
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../../supabaseClient';

// ==================== HELPER FUNCTIONS ====================
const removeUndefinedValues = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  
  const cleanObj = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null) {
      cleanObj[key] = value === Object(value) ? removeUndefinedValues(value) : value;
    }
  }
  return cleanObj;
};

const standardizeQuestionFormat = (questions) => {
  if (!Array.isArray(questions)) {
    if (questions && typeof questions === 'object') {
      return Object.values(questions);
    }
    return [];
  }
  return questions;
};

// ==================== DUPLICATE QUESTION FUNCTION ====================
const addDuplicateQuestionToSurvey = (questions) => {
  console.log('🔄 Adding duplicate question...');
  
  if (questions.length < 1) {
    console.log('❌ Not enough questions to add duplicate');
    return { questions, duplicateQuestionIds: [] };
  }
  
  // Find eligible questions (non-duplicate, non-attention check, with options)
  const eligibleQuestions = questions.filter(q => {
    // Skip if already duplicate or attention check
    if (q.isDuplicate || q.isAttentionCheck) return false;
    
    // Must be multiple choice type
    if (!['multiple_choice', 'checkboxes', 'dropdown'].includes(q.questionType)) return false;
    
    // Must have question text
    if (!q.questionText || q.questionText.trim().length < 3) return false;
    
    // Must have options
    if (!q.options) return false;
    
    // Ensure options is an array
    let optionsArray = [];
    if (Array.isArray(q.options)) {
      optionsArray = q.options;
    } else if (typeof q.options === 'object') {
      optionsArray = Object.values(q.options);
    }
    
    return optionsArray.length >= 2;
  });
  
  if (eligibleQuestions.length === 0) {
    console.log('⚠️ No eligible questions for duplication');
    return { questions, duplicateQuestionIds: [] };
  }
  
  console.log(`📈 Found ${eligibleQuestions.length} eligible questions`);
  
  // Pick random question to duplicate
  const randomIndex = Math.floor(Math.random() * eligibleQuestions.length);
  const originalQuestion = { ...eligibleQuestions[randomIndex] };
  
  // Convert options to array if needed
  let originalOptions = [];
  if (Array.isArray(originalQuestion.options)) {
    originalOptions = [...originalQuestion.options];
  } else if (typeof originalQuestion.options === 'object') {
    originalOptions = Object.values(originalQuestion.options);
  }
  
  // Create duplicate question ID
  const duplicateId = `dup_${originalQuestion.id}_${Date.now()}`;
  
  // Create duplicate question object
  const duplicateQuestion = {
    ...originalQuestion,
    id: duplicateId,
    questionText: originalQuestion.questionText,
    questionType: originalQuestion.questionType,
    isDuplicate: true,
    originalQuestionId: String(originalQuestion.id),
    originalQuestionText: originalQuestion.questionText,
    isRequired: true,
    options: [...originalOptions],
    isHiddenFromCreator: false
  };
  
  // Insert at random position
  const insertPosition = 1 + Math.floor(Math.random() * (questions.length - 1));
  
  console.log(`📍 Inserting duplicate at position ${insertPosition + 1}`);
  
  const updatedQuestions = [...questions];
  updatedQuestions.splice(insertPosition, 0, duplicateQuestion);
  
  // Create duplicate question IDs array
  const duplicateQuestionIds = [{
    originalQuestionId: String(originalQuestion.id),
    duplicateQuestionId: duplicateId,
    originalQuestionText: originalQuestion.questionText,
    duplicateQuestionText: duplicateQuestion.questionText,
    questionType: originalQuestion.questionType,
    insertPosition: insertPosition,
    createdAt: new Date().toISOString()
  }];
  
  console.log('✅ Duplicate question added');
  
  return { 
    questions: updatedQuestions, 
    duplicateQuestionIds 
  };
};

// ==================== ATTENTION CHECK FUNCTION ====================
const addAttentionCheckQuestion = (questions) => {
  console.log('🎯 Adding attention check question...');
  
  if (questions.length < 1) {
    console.log('❌ Not enough questions for attention check');
    return { questions, attentionCheckInfo: null };
  }
  
  // Find eligible questions (non-duplicate, multiple choice type)
  const eligibleQuestions = questions.filter(q => {
    if (q.isDuplicate || q.isAttentionCheck) return false;
    
    if (!['multiple_choice', 'checkboxes', 'dropdown'].includes(q.questionType)) return false;
    
    if (!q.questionText || q.questionText.trim().length < 3) return false;
    
    if (!q.options) return false;
    
    let optionsArray = [];
    if (Array.isArray(q.options)) {
      optionsArray = q.options;
    } else if (typeof q.options === 'object') {
      optionsArray = Object.values(q.options);
    }
    
    return optionsArray.length >= 2;
  });
  
  if (eligibleQuestions.length === 0) {
    console.log('⚠️ No eligible questions for attention check');
    return { questions, attentionCheckInfo: null };
  }
  
  console.log(`📈 Found ${eligibleQuestions.length} eligible questions`);
  
  // Pick random question
  const randomIndex = Math.floor(Math.random() * eligibleQuestions.length);
  const originalQuestion = { ...eligibleQuestions[randomIndex] };
  
  // Convert options to array if needed
  let originalOptions = [];
  if (Array.isArray(originalQuestion.options)) {
    originalOptions = [...originalQuestion.options];
  } else if (typeof originalQuestion.options === 'object') {
    originalOptions = Object.values(originalQuestion.options);
  }
  
  // Create attention check question ID
  const attentionCheckId = `attn_${originalQuestion.id}_${Date.now()}`;
  
  // Create the attention check question
  const attentionCheckQuestion = {
    ...originalQuestion,
    id: attentionCheckId,
    questionText: originalQuestion.questionText,
    isAttentionCheck: true,
    originalQuestionId: String(originalQuestion.id),
    originalQuestionText: originalQuestion.questionText,
    isRequired: true,
    options: [...originalOptions],
    isHiddenFromCreator: false
  };
  
  // Insert at random position
  const insertPosition = Math.min(
    questions.length - 1,
    Math.max(1, Math.floor(Math.random() * (questions.length - 1)))
  );
  
  console.log(`📍 Inserting attention check at position ${insertPosition + 1}`);
  
  const updatedQuestions = [...questions];
  updatedQuestions.splice(insertPosition, 0, attentionCheckQuestion);
  
  // Create attention check info
  const attentionCheckInfo = {
    originalQuestionId: String(originalQuestion.id),
    attentionCheckQuestionId: attentionCheckId,
    originalQuestionText: originalQuestion.questionText,
    insertPosition: insertPosition,
    timestamp: new Date().toISOString()
  };
  
  console.log('🎉 Attention check question added!');
  
  return { 
    questions: updatedQuestions, 
    attentionCheckInfo 
  };
};

// ==================== CONSTANTS ====================
const surveyCategories = [
  "Customer Feedback", "Market Research", "Employee Satisfaction", 
  "Product Feedback", "Academic Research", "Event Feedback",
  "Healthcare Survey", "User Experience", "Brand Awareness", "Social Research"
];

const questionTypes = [
  { id: 'multiple_choice', name: 'Multiple Choice', icon: 'radiobox-marked', description: 'User selects one option' },
  { id: 'checkboxes', name: 'Checkboxes', icon: 'checkbox-multiple-marked', description: 'User can select multiple options' },
  { id: 'short_answer', name: 'Short Answer', icon: 'text-short', description: 'User enters short text' },
  { id: 'long_answer', name: 'Long Answer', icon: 'text-long', description: 'User enters detailed text' },
  { id: 'dropdown', name: 'Dropdown', icon: 'menu-down', description: 'User selects from dropdown' },
  { id: 'linear_scale', name: 'Linear Scale', icon: 'format-list-numbered', description: 'User rates on a scale' },
  { id: 'rating', name: 'Star Rating', icon: 'star', description: 'User gives star rating' },
  { id: 'date', name: 'Date', icon: 'calendar', description: 'User selects date' },
  { id: 'time', name: 'Time', icon: 'clock', description: 'User selects time' },
  { id: 'file_upload', name: 'File Upload', icon: 'file-upload', description: 'User uploads file' },
  { id: 'email', name: 'Email', icon: 'email', description: 'User enters email' },
  { id: 'phone', name: 'Phone Number', icon: 'phone', description: 'User enters phone' }
];

const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];
const ageOptions = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const maritalStatusOptions = ["Single", "Married", "Divorced", "Widowed", "Separated"];
const educationOptions = ['Matric/O-Levels', 'Intermediate/A-Levels', 'Bachelors', 'Masters', 'PhD'];
const pakistanCities = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala"];
const professionOptions = ["Student", "Teacher", "Engineer", "Software Developer", "Doctor", "Business Owner", "Accountant", "Marketing Manager", "Government Employee", "Freelancer", "Shopkeeper", "Housewife", "Retired", "Unemployed", "Other"];
const salaryOptions = ["0-25K", "26K-50K", "51K-75K", "76K-100K", "101K-150K", "151K-200K", "201K-300K", "301K-500K", "500K+"];

const INTEREST_DATA = [
  { id: 'sports', name: 'Sports', subCategories: ['Cricket', 'Football', 'Basketball', 'Tennis', 'Gym'] },
  { id: 'reading', name: 'Reading', subCategories: ['Fiction', 'Non-Fiction', 'Biography', 'Self-Help'] },
  { id: 'art', name: 'Arts & Culture', subCategories: ['Painting', 'Music', 'Dancing', 'Acting'] },
  { id: 'travel', name: 'Travelling', subCategories: ['Adventure', 'Cultural Trips', 'Local Sightseeing'] },
  { id: 'digital', name: 'Digital', subCategories: ['Gaming', 'Social Media', 'Content Creation'] },
];

const ICON_OPTIONS = [
  { name: 'star-outline', color: '#FFB84D' },
  { name: 'image-outline', color: '#8B4DFF' },
  { name: 'camera-outline', color: '#00A0FF' },
  { name: 'heart-outline', color: '#FF94B0' },
  { name: 'tag-outline', color: '#33C37D' },
  { name: 'alert-circle-outline', color: '#FF6B6B' }
];

// ==================== MAIN COMPONENT ====================
const CreateNewSurveyScreen = ({ navigation, route }) => {
  const [isPublicForm, setIsPublicForm] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  
  const [formHeading, setFormHeading] = useState('');
  const [formDescription, setFormDescription] = useState('');
  
  // ADDED BACK: Estimated Time
  const [estimatedTime, setEstimatedTime] = useState(300);
  const [minTimeThreshold, setMinTimeThreshold] = useState(60);
  const [maxTimeThreshold, setMaxTimeThreshold] = useState(540);
  
  // Demographic filters
  const [selectedGender, setSelectedGender] = useState(null);
  const [showGenderDropdown, setShowGenderDropdown] = useState(false);
  const [selectedAge, setSelectedAge] = useState(null);
  const [showAgeDropdown, setShowAgeDropdown] = useState(false);
  const [selectedMaritalStatus, setSelectedMaritalStatus] = useState(null);
  const [showMaritalStatusDropdown, setShowMaritalStatusDropdown] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [selectedEducation, setSelectedEducation] = useState(null);
  const [showEducationDropdown, setShowEducationDropdown] = useState(false);
  const [selectedProfession, setSelectedProfession] = useState(null);
  const [showProfessionDropdown, setShowProfessionDropdown] = useState(false);
  const [selectedSalary, setSelectedSalary] = useState(null);
  const [showSalaryDropdown, setShowSalaryDropdown] = useState(false);
  
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [showInterestsDropdown, setShowInterestsDropdown] = useState(false);
  const [showSubCategoryModal, setShowSubCategoryModal] = useState(false);
  const [selectedMainCategory, setSelectedMainCategory] = useState(null);

  // Empty strings for placeholders
  const [questions, setQuestions] = useState([
    {
      id: 1,
      questionText: '',
      questionType: 'multiple_choice',
      options: ['', '', ''],
      isRequired: true,
      media: null
    }
  ]);
  
  const [showQuestionTypeDropdown, setShowQuestionTypeDropdown] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const [showImageIconActionModal, setShowImageIconActionModal] = useState(false);
  const [showIconPickerModal, setShowIconPickerModal] = useState(false);

  const [validationErrors, setValidationErrors] = useState({
    formHeading: false,
    formDescription: false,
    category: false,
    questions: {}
  });

  const [isSaving, setIsSaving] = useState(false);
  const [draftId, setDraftId] = useState(null);
  
  // Store duplicate and attention check info (HIDDEN FROM UI)
  const [duplicateQuestionIds, setDuplicateQuestionIds] = useState([]);
  const [attentionCheckInfo, setAttentionCheckInfo] = useState(null);

  // ==================== EFFECTS ====================
  useEffect(() => {
    const newMinTime = Math.max(60, estimatedTime - 240);
    const newMaxTime = estimatedTime + 240;
    setMinTimeThreshold(newMinTime);
    setMaxTimeThreshold(newMaxTime);
  }, [estimatedTime]);

  useEffect(() => {
    const loadDraftData = async () => {
      const draftData = route.params?.draftData;
      
      if (draftData) {
        console.log('🔍 Loading draft data for editing');
        
        setFormHeading(draftData.formHeading || '');
        setFormDescription(draftData.formDescription || '');
        setSelectedCategory(draftData.selectedCategory || null);
        setIsPublicForm(draftData.isPublicForm || false);
        
        // ADDED BACK: Load estimated time
        setEstimatedTime(draftData.estimated_completion_time || 300);
        setMinTimeThreshold(draftData.min_time_threshold || Math.max(60, (draftData.estimated_completion_time || 300) - 240));
        setMaxTimeThreshold(draftData.max_time_threshold || (draftData.estimated_completion_time || 300) + 240);
        
        if (draftData.id) {
          setDraftId(draftData.id.toString());
        }
        
        // Load duplicate question IDs if they exist
        if (draftData.duplicate_question_ids) {
          setDuplicateQuestionIds(draftData.duplicate_question_ids);
        }
        
        // Load attention check info if it exists
        if (draftData.attention_check_info) {
          setAttentionCheckInfo(draftData.attention_check_info);
        }
        
        const transformedQuestions = standardizeQuestionFormat(draftData.questions || [])
          .map((question, index) => {
            let optionsArray = [];
            if (question.options) {
              if (Array.isArray(question.options)) {
                optionsArray = question.options;
              } else if (typeof question.options === 'object') {
                optionsArray = Object.values(question.options);
              }
            }
            
            if (['multiple_choice', 'checkboxes', 'dropdown'].includes(question.questionType)) {
              while (optionsArray.length < 3) {
                optionsArray.push('');
              }
            }
        
            return {
              id: question.id || index + 1,
              questionText: question.questionText || '',
              questionType: question.questionType || 'multiple_choice',
              options: optionsArray,
              isRequired: question.isRequired !== undefined ? question.isRequired : true,
              media: question.media || null,
              isDuplicate: question.isDuplicate || false,
              isAttentionCheck: question.isAttentionCheck || false,
              originalQuestionId: question.originalQuestionId || null,
              originalQuestionText: question.originalQuestionText || null
            };
          });
        
        if (transformedQuestions.length === 0) {
          transformedQuestions.push({
            id: 1,
            questionText: '',
            questionType: 'multiple_choice',
            options: ['', '', ''],
            isRequired: true,
            media: null
          });
        }
        
        setQuestions(transformedQuestions);
        
        if (draftData.demographicFilters) {
          setSelectedGender(draftData.demographicFilters.gender);
          setSelectedAge(draftData.demographicFilters.age);
          setSelectedMaritalStatus(draftData.demographicFilters.maritalStatus);
          setSelectedLocation(draftData.demographicFilters.location);
          setSelectedEducation(draftData.demographicFilters.education);
          setSelectedProfession(draftData.demographicFilters.profession);
          setSelectedSalary(draftData.demographicFilters.salary);
          setSelectedInterests(draftData.demographicFilters.interests || []);
        }
      }
    };

    loadDraftData();
  }, [route.params]);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          console.log('Media library permission not granted');
        }
      } catch (e) {}
    })();
  }, []);

  // ==================== HANDLERS ====================
  const handlePublicFormToggle = (value) => {
    if (value) {
      Alert.alert(
        "Switch to Public Form",
        "Public forms are visible to ALL users. All demographic filters will be removed.",
        [
          { text: "Cancel", style: "cancel" },
          { 
            text: "Continue", 
            onPress: () => {
              setIsPublicForm(true);
              setSelectedGender(null);
              setSelectedAge(null);
              setSelectedMaritalStatus(null);
              setSelectedLocation(null);
              setSelectedEducation(null);
              setSelectedProfession(null);
              setSelectedSalary(null);
              setSelectedInterests([]);
            }
          }
        ]
      );
    } else {
      setIsPublicForm(false);
    }
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setShowCategoryDropdown(false);
    if (validationErrors.category) {
      setValidationErrors(prev => ({ ...prev, category: false }));
    }
  };

  const closeAllDropdowns = () => {
    setShowCategoryDropdown(false);
    setShowGenderDropdown(false);
    setShowAgeDropdown(false);
    setShowMaritalStatusDropdown(false);
    setShowLocationDropdown(false);
    setShowEducationDropdown(false);
    setShowProfessionDropdown(false);
    setShowSalaryDropdown(false);
    setShowInterestsDropdown(false);
    setShowQuestionTypeDropdown(false);
  };

  const createDropdownHandler = (setSelected, setShowDropdown) => (value) => {
    setSelected(value);
    setShowDropdown(false);
  };

  // ==================== VALIDATION ====================
  const validateFormForPreview = () => {
    const errors = {
      formHeading: !formHeading.trim(),
      formDescription: !formDescription.trim(),
      category: !selectedCategory,
      questions: {}
    };

    questions.forEach((question, index) => {
      const questionErrors = {};
      
      if (!question.questionText.trim()) {
        questionErrors.text = true;
      }
      
      if (['multiple_choice', 'checkboxes', 'dropdown'].includes(question.questionType)) {
        const emptyOptions = question.options.some(option => !option.trim());
        if (emptyOptions) {
          questionErrors.options = true;
        }
      }
      
      if (Object.keys(questionErrors).length > 0) {
        errors.questions[index] = questionErrors;
      }
    });

    setValidationErrors(errors);
    return !errors.formHeading && !errors.formDescription && !errors.category && Object.keys(errors.questions).length === 0;
  };

  // ==================== QUESTION HANDLERS ====================
  const updateQuestionText = (text) => {
    const updatedQuestions = [...questions];
    updatedQuestions[currentQuestionIndex] = {
      ...updatedQuestions[currentQuestionIndex],
      questionText: text
    };
    setQuestions(updatedQuestions);

    if (validationErrors.questions[currentQuestionIndex]?.text && text.trim()) {
      setValidationErrors(prev => ({
        ...prev,
        questions: {
          ...prev.questions,
          [currentQuestionIndex]: { ...prev.questions[currentQuestionIndex], text: false }
        }
      }));
    }
  };

  const updateOptionText = (optionIndex, text) => {
    const updatedQuestions = [...questions];
    const updatedOptions = [...updatedQuestions[currentQuestionIndex].options];
    updatedOptions[optionIndex] = text;
    updatedQuestions[currentQuestionIndex] = {
      ...updatedQuestions[currentQuestionIndex],
      options: updatedOptions
    };
    setQuestions(updatedQuestions);

    const currentQuestion = updatedQuestions[currentQuestionIndex];
    const hasEmptyOptions = currentQuestion.options.some(option => !option.trim());
    
    if (validationErrors.questions[currentQuestionIndex]?.options && !hasEmptyOptions) {
      setValidationErrors(prev => ({
        ...prev,
        questions: {
          ...prev.questions,
          [currentQuestionIndex]: { ...prev.questions[currentQuestionIndex], options: false }
        }
      }));
    }
  };

  const addNewOption = () => {
    const updatedQuestions = [...questions];
    const updatedOptions = [...updatedQuestions[currentQuestionIndex].options];
    updatedOptions.push('');
    updatedQuestions[currentQuestionIndex] = {
      ...updatedQuestions[currentQuestionIndex],
      options: updatedOptions
    };
    setQuestions(updatedQuestions);
  };

  const removeOption = (optionIndex) => {
    const updatedQuestions = [...questions];
    const updatedOptions = [...updatedQuestions[currentQuestionIndex].options];
    if (updatedOptions.length > 1) {
      updatedOptions.splice(optionIndex, 1);
      updatedQuestions[currentQuestionIndex] = {
        ...updatedQuestions[currentQuestionIndex],
        options: updatedOptions
      };
      setQuestions(updatedQuestions);
    }
  };

  const addNewQuestion = () => {
    const newQuestion = {
      id: questions.length + 1,
      questionText: '',
      questionType: 'multiple_choice',
      options: ['', '', ''],
      isRequired: true,
      media: null,
      isDuplicate: false,
      isAttentionCheck: false
    };
    setQuestions([...questions, newQuestion]);
    setCurrentQuestionIndex(questions.length);
  };

  const toggleQuestionRequired = () => {
    const updatedQuestions = [...questions];
    updatedQuestions[currentQuestionIndex] = {
      ...updatedQuestions[currentQuestionIndex],
      isRequired: !updatedQuestions[currentQuestionIndex].isRequired
    };
    setQuestions(updatedQuestions);
  };

  const removeQuestion = (indexToRemove) => {
    if (questions.length === 1) {
      const resetQuestion = {
        id: 1,
        questionText: '',
        questionType: 'multiple_choice',
        options: ['', '', ''],
        isRequired: true,
        media: null,
        isDuplicate: false,
        isAttentionCheck: false
      };
      setQuestions([resetQuestion]);
      setCurrentQuestionIndex(0);
      
      setValidationErrors(prev => ({
        ...prev,
        questions: {}
      }));
      return;
    }

    const updated = questions.filter((_, idx) => idx !== indexToRemove);
    const reId = updated.map((q, idx) => ({ ...q, id: idx + 1 }));
    setQuestions(reId);

    const newValidationErrors = { ...validationErrors.questions };
    delete newValidationErrors[indexToRemove];
    
    const reindexedErrors = {};
    Object.keys(newValidationErrors).forEach(key => {
      const oldIndex = parseInt(key);
      if (oldIndex > indexToRemove) {
        reindexedErrors[oldIndex - 1] = newValidationErrors[key];
      } else if (oldIndex < indexToRemove) {
        reindexedErrors[oldIndex] = newValidationErrors[key];
      }
    });

    setValidationErrors(prev => ({
      ...prev,
      questions: reindexedErrors
    }));

    if (indexToRemove === currentQuestionIndex) {
      const newIndex = Math.max(0, currentQuestionIndex - 1);
      setCurrentQuestionIndex(newIndex);
    } else if (indexToRemove < currentQuestionIndex) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    } else {
      setCurrentQuestionIndex(currentQuestionIndex);
    }
  };

  // ==================== INTEREST HANDLERS ====================
  const handleMainCategorySelect = (category) => {
    if (isPublicForm) return;
    setSelectedMainCategory(category);
    setShowInterestsDropdown(false);
    setShowSubCategoryModal(true);
  };

  const handleSubCategorySelect = (subCategory) => {
    const interestString = `${selectedMainCategory.name} - ${subCategory}`;
    
    setSelectedInterests(prev => {
      if (prev.includes(interestString)) {
        return prev.filter(item => item !== interestString);
      }
      return [...prev, interestString];
    });
  };

  const isSubCategorySelected = (subCategory) => {
    const interestString = `${selectedMainCategory.name} - ${subCategory}`;
    return selectedInterests.includes(interestString);
  };

  const removeInterest = (interest) => {
    if (isPublicForm) return;
    setSelectedInterests(prev => prev.filter(item => item !== interest));
  };

  const getSelectedInterestsDisplay = () => {
    if (selectedInterests.length === 0) return "Any";
    if (selectedInterests.length === 1) return selectedInterests[0];
    return `${selectedInterests.length} interests selected`;
  };

  // ==================== MEDIA HANDLERS ====================
  const openImageIconAction = () => {
    setShowImageIconActionModal(true);
  };

  const pickImageFromLibrary = async () => {
    try {
      setShowImageIconActionModal(false);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled) {
        const updated = [...questions];
        updated[currentQuestionIndex] = {
          ...updated[currentQuestionIndex],
          media: {
            type: 'image',
            uri: result.assets[0].uri
          }
        };
        setQuestions(updated);
      }
    } catch (e) {
      Alert.alert('Error', 'Could not open image library.');
    }
  };

  const openIconPicker = () => {
    setShowImageIconActionModal(false);
    setShowIconPickerModal(true);
  };

  const setIconForCurrentQuestion = (iconName, iconColor) => {
    const updated = [...questions];
    updated[currentQuestionIndex] = {
      ...updated[currentQuestionIndex],
      media: {
        type: 'icon',
        iconName,
        iconColor
      }
    };
    setQuestions(updated);
    setShowIconPickerModal(false);
  };

  const removeMediaFromCurrentQuestion = () => {
    const updated = [...questions];
    updated[currentQuestionIndex] = {
      ...updated[currentQuestionIndex],
      media: null
    };
    setQuestions(updated);
    setShowImageIconActionModal(false);
    setShowIconPickerModal(false);
  };

  // ==================== DATABASE OPERATIONS ====================
  const saveDraftToSupabase = async (questionsToSave = questions) => {
  try {
    console.log('=== SAVE DRAFT STARTED ===');
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      throw new Error("User not authenticated. Please sign in again.");
    }
    
    const userId = user.id;
    
    const minTime = Math.max(60, estimatedTime - 240);
    const maxTime = estimatedTime + 240;
    
    let demographicFilters = {};
    
    if (!isPublicForm) {
      demographicFilters = removeUndefinedValues({
        gender: selectedGender,
        age: selectedAge,
        marital_status: selectedMaritalStatus,
        location: selectedLocation,
        education: selectedEducation,
        profession: selectedProfession,
        salary: selectedSalary,
        interests: selectedInterests.length > 0 ? selectedInterests : []
      });
    }

    // Apply automatic quality validation (ALWAYS ENABLED - HIDDEN FROM USER)
    let finalQuestions = [...questionsToSave];
    let finalDuplicateQuestionIds = [...duplicateQuestionIds];
    let finalAttentionCheckInfo = attentionCheckInfo;
    
    // Reset and re-add attention questions (ALWAYS ADD ATTENTION CHECK)
    finalQuestions = finalQuestions.filter(q => !q.isDuplicate && !q.isAttentionCheck);
    finalDuplicateQuestionIds = [];
    finalAttentionCheckInfo = null;
    
    // Always add attention check (NO OPTION FOR USER)
    console.log('🎯 Adding attention check (automatically)...');
    const result = addAttentionCheckQuestion(finalQuestions);
    finalQuestions = result.questions;
    finalAttentionCheckInfo = result.attentionCheckInfo;

    const surveyData = removeUndefinedValues({
      title: formHeading.trim() || "Untitled Survey",
      description: formDescription.trim() || "No description",
      category: selectedCategory,
      is_public_form: isPublicForm,
      plan: 'basic',
      plan_name: 'Basic Plan',
      questions: finalQuestions.map(q => {
        const cleanQuestion = removeUndefinedValues(q);
        
        let optionsArray = [];
        if (cleanQuestion.options) {
          if (Array.isArray(cleanQuestion.options)) {
            optionsArray = cleanQuestion.options;
          } else if (typeof cleanQuestion.options === 'object') {
            optionsArray = Object.values(cleanQuestion.options);
          }
        }
        
        if (['multiple_choice', 'checkboxes', 'dropdown'].includes(cleanQuestion.questionType)) {
          while (optionsArray.length < 2) {
            optionsArray.push('');
          }
        }
        
        return {
          ...cleanQuestion,
          options: optionsArray,
          id: String(cleanQuestion.id || Date.now())
        };
      }),
      demographic_filters: isPublicForm ? null : (Object.keys(demographicFilters).length > 0 ? demographicFilters : null),
      is_draft: true,
      status: 'draft',
      responses_collected: 0,
      total_responses: 100,
      price: 300,
      user_id: userId,
      
      // ADDED BACK: Estimated time (visible to creator)
      estimated_completion_time: estimatedTime,
      min_time_threshold: minTime,
      max_time_threshold: maxTime,
      
      // ALWAYS ENABLED - HIDDEN FROM UI
      attention_check_enabled: true,
      attention_check_info: finalAttentionCheckInfo,
      quality_validation_enabled: true,
      duplicate_questions_enabled: false, // Not used since attention check is always on
      duplicate_question_ids: '[]',
      
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    if (!surveyData.title || !surveyData.category) {
      throw new Error("Title and category are required for draft");
    }

    console.log('Survey data prepared (attention check always added)');

    const { data, error } = await supabase
      .from('surveys')
      .insert([surveyData])
      .select();

    if (error) {
      console.error('Supabase Insert Error:', error);
      throw new Error(error.message || 'Failed to save draft');
    }

    console.log('✅ Draft saved successfully!');
    
    const savedId = data?.[0]?.id;
    if (!savedId) {
      throw new Error("No ID returned from database");
    }
    
    setQuestions(finalQuestions);
    setDuplicateQuestionIds(finalDuplicateQuestionIds);
    setAttentionCheckInfo(finalAttentionCheckInfo);
    
    return savedId.toString();
    
  } catch (error) {
    console.error('❌ Error saving draft to Supabase:', error);
    throw error;
  }
};

  const updateDraftInSupabase = async (questionsToSave = questions) => {
  try {
    console.log('=== UPDATE DRAFT STARTED ===');
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      throw new Error("User not authenticated. Please sign in again.");
    }
    
    const userId = user.id;
    
    const minTime = Math.max(60, estimatedTime - 240);
    const maxTime = estimatedTime + 240;
    
    let demographicFilters = {};
    
    if (!isPublicForm) {
      demographicFilters = removeUndefinedValues({
        gender: selectedGender,
        age: selectedAge,
        marital_status: selectedMaritalStatus,
        location: selectedLocation,
        education: selectedEducation,
        profession: selectedProfession,
        salary: selectedSalary,
        interests: selectedInterests.length > 0 ? selectedInterests : []
      });
    }

    // Apply automatic quality validation (ALWAYS ENABLED)
    let finalQuestions = [...questionsToSave];
    let finalDuplicateQuestionIds = [...duplicateQuestionIds];
    let finalAttentionCheckInfo = attentionCheckInfo;
    
    // Reset and re-add attention questions
    finalQuestions = finalQuestions.filter(q => !q.isDuplicate && !q.isAttentionCheck);
    finalDuplicateQuestionIds = [];
    finalAttentionCheckInfo = null;
    
    // Always add attention check
    console.log('🎯 Adding attention check (automatically)...');
    const result = addAttentionCheckQuestion(finalQuestions);
    finalQuestions = result.questions;
    finalAttentionCheckInfo = result.attentionCheckInfo;

    const updateData = removeUndefinedValues({
      title: formHeading.trim() || "Untitled Survey",
      description: formDescription.trim() || "No description",
      category: selectedCategory,
      is_public_form: isPublicForm,
      plan: 'basic',
      plan_name: 'Basic Plan',
      questions: finalQuestions.map(q => {
        const cleanQuestion = removeUndefinedValues(q);
        
        let optionsArray = [];
        if (cleanQuestion.options) {
          if (Array.isArray(cleanQuestion.options)) {
            optionsArray = cleanQuestion.options;
          } else if (typeof cleanQuestion.options === 'object') {
            optionsArray = Object.values(cleanQuestion.options);
          }
        }
        
        if (['multiple_choice', 'checkboxes', 'dropdown'].includes(cleanQuestion.questionType)) {
          while (optionsArray.length < 2) {
            optionsArray.push('');
          }
        }
        
        return {
          ...cleanQuestion,
          options: optionsArray,
          id: String(cleanQuestion.id || Date.now())
        };
      }),
      demographic_filters: isPublicForm ? null : (Object.keys(demographicFilters).length > 0 ? demographicFilters : null),
      
      // ADDED BACK: Estimated time
      estimated_completion_time: estimatedTime,
      min_time_threshold: minTime,
      max_time_threshold: maxTime,
      
      // ALWAYS ENABLED - HIDDEN FROM UI
      attention_check_enabled: true,
      attention_check_info: finalAttentionCheckInfo,
      quality_validation_enabled: true,
      duplicate_questions_enabled: false,
      duplicate_question_ids: '[]',
      
      updated_at: new Date().toISOString()
    });

    console.log('Updating draft ID:', draftId);

    const { data, error } = await supabase
      .from('surveys')
      .update(updateData)
      .eq('id', draftId)
      .select();

    if (error) {
      console.error('Supabase Update Error:', error);
      throw new Error(error.message || 'Failed to update draft');
    }

    console.log('✅ Draft updated successfully!');
    
    setQuestions(finalQuestions);
    setDuplicateQuestionIds(finalDuplicateQuestionIds);
    setAttentionCheckInfo(finalAttentionCheckInfo);
    
    return draftId;
    
  } catch (error) {
    console.error('❌ Error updating draft in Supabase:', error);
    throw error;
  }
};

  // ==================== ACTIONS ====================
  const handleSaveDraft = async () => {
    try {
      if (isSaving) return;
      
      setIsSaving(true);
      console.log('=== SAVE DRAFT ACTION ===');
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert(
          "Authentication Required",
          "You need to be signed in to save drafts.",
          [{ text: "OK", onPress: () => navigation.navigate('SignIn') }]
        );
        setIsSaving(false);
        return;
      }
      
      console.log('Form Heading:', formHeading);
      console.log('Category:', selectedCategory);
      console.log('Questions count:', questions.length);
      
      let savedDraftId;
      
      if (draftId) {
        console.log('Updating existing draft...');
        savedDraftId = await updateDraftInSupabase();
      } else {
        console.log('Creating new draft...');
        if (!formHeading.trim() || !selectedCategory) {
          Alert.alert(
            "Incomplete Form",
            "Please fill at least:\n• Form Heading\n• Category\n\nYou can save as draft, but these are required to publish.",
            [
              { text: "Cancel", style: "cancel", onPress: () => setIsSaving(false) },
              { 
                text: "Save Anyway", 
                onPress: async () => {
                  try {
                    console.log('Saving draft without required fields...');
                    const newDraftId = await saveDraftToSupabase();
                    console.log('Draft saved with ID:', newDraftId);
                    setDraftId(newDraftId);
                    Alert.alert(
                      "Draft Saved", 
                      "Draft saved successfully!",
                      [{ 
                        text: "OK", 
                        onPress: () => navigation.navigate('CreatorDashboard')
                      }]
                    );
                  } catch (error) {
                    console.error('Save error details:', error);
                    Alert.alert("Error", `Failed to save: ${error.message}`);
                  } finally {
                    setIsSaving(false);
                  }
                }
              }
            ]
          );
          return;
        } else {
          savedDraftId = await saveDraftToSupabase();
          setDraftId(savedDraftId);
        }
      }
      
      console.log('Draft saved/updated with ID:', savedDraftId);
      Alert.alert(
        "Draft Saved", 
        draftId ? "Draft updated successfully!" : "Draft saved successfully!",
        [{ 
          text: "OK", 
          onPress: () => navigation.navigate('CreatorDashboard')
        }]
      );
      
    } catch (error) {
      console.error('=== SAVE DRAFT ERROR ===');
      console.error('Error message:', error.message);
      console.error('Full error:', error);
      Alert.alert("Error", `Failed to save draft: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreview = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert(
        "Authentication Required",
        "You need to be signed in to save and preview surveys.",
        [{ text: "OK", onPress: () => navigation.navigate('SignIn') }]
      );
      return;
    }
    
    if (!validateFormForPreview()) {
      Alert.alert(
        "Validation Error",
        "Please fix the following issues:\n\n" +
        (validationErrors.formHeading ? "• Form heading cannot be empty\n" : "") +
        (validationErrors.formDescription ? "• Form description cannot be empty\n" : "") +
        (validationErrors.category ? "• Category must be selected\n" : "") +
        (Object.keys(validationErrors.questions).length > 0 ? "• Some questions have empty fields or options\n" : ""),
        [{ text: "OK" }]
      );
      return;
    }

    try {
      let finalQuestions = [...questions];
      let finalAttentionInfo = attentionCheckInfo;
      
      // Apply automatic attention check for preview
      console.log('🎯 Adding attention check for preview...');
      const result = addAttentionCheckQuestion(finalQuestions);
      finalQuestions = result.questions;
      finalAttentionInfo = result.attentionCheckInfo;
      
      let previewDraftId = draftId;
      
      if (!draftId) {
        console.log('No existing draft, creating new one for preview...');
        previewDraftId = await saveDraftToSupabase(finalQuestions);
        setDraftId(previewDraftId);
      } else {
        console.log('Updating existing draft for preview...');
        previewDraftId = await updateDraftInSupabase(finalQuestions);
      }
      
      if (!previewDraftId) {
        throw new Error("Draft saved/updated but no ID returned");
      }
      
      const safeDraftId = previewDraftId.toString();
      
      const formData = {
        id: safeDraftId,
        formHeading: formHeading.trim() || "Untitled Survey",
        formDescription: formDescription.trim() || "No description",
        selectedCategory,
        isPublicForm,
        questions: finalQuestions, // Use finalQuestions WITH attention check
        demographicFilters: {
          gender: selectedGender,
          age: selectedAge,
          maritalStatus: selectedMaritalStatus,
          location: selectedLocation,
          education: selectedEducation,
          profession: selectedProfession,
          salary: selectedSalary,
          interests: selectedInterests
        },
        estimated_completion_time: estimatedTime,
        min_time_threshold: Math.max(60, estimatedTime - 240),
        max_time_threshold: estimatedTime + 240,
        isFromDraft: true,
        user_id: user.id
      };

      console.log('Navigating to Preview with draft ID:', safeDraftId);
      console.log('Final questions count:', finalQuestions.length);
      
      navigation.navigate('PreviewScreen', { 
        formData,
        draftId: safeDraftId
      });
      
    } catch (error) {
      console.error('Error saving draft for preview:', error);
      Alert.alert(
        "Save Failed", 
        `Could not save draft: ${error.message}\n\nPlease try saving manually first.`
      );
    }
  };

  const getDraftDisplayText = () => {
    if (!draftId) return '';
    
    try {
      const draftIdStr = String(draftId);
      if (draftIdStr.length > 8) {
        return `${draftIdStr.substring(0, 8)}...`;
      }
      return draftIdStr;
    } catch (error) {
      console.error('Error formatting draft ID:', error);
      return draftId;
    }
  };

  // ==================== RENDER HELPERS ====================
  const renderDropdown = (options, selectedValue, showDropdown, setShowDropdown, onSelect, placeholder, disabled = false) => (
    <View style={styles.dropdownContainer}>
      <TouchableOpacity 
        style={[
          styles.dropdownInput,
          disabled && styles.disabledDropdown
        ]}
        onPress={() => {
          if (disabled) return;
          closeAllDropdowns();
          setShowDropdown(!showDropdown);
        }}
        disabled={disabled}
      >
        <Text style={[
          selectedValue ? styles.dropdownSelected : styles.dropdownPlaceholder,
          disabled && styles.disabledText
        ]}>
          {selectedValue || placeholder}
        </Text>
        <MaterialIcons 
          name={showDropdown ? "keyboard-arrow-up" : "keyboard-arrow-down"} 
          size={24} 
          color={disabled ? "#ccc" : "#aaa"} 
        />
      </TouchableOpacity>

      {showDropdown && !disabled && (
        <View style={styles.dropdownOptions}>
          <ScrollView 
            style={styles.dropdownScrollView}
            nestedScrollEnabled={true}
            showsVerticalScrollIndicator={true}
          >
            {options.map((option, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.dropdownOption,
                  selectedValue === option && styles.selectedDropdownOption
                ]}
                onPress={() => onSelect(option)}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    selectedValue === option && styles.selectedDropdownOptionText
                  ]}
                >
                  {option}
                </Text>
                {selectedValue === option && (
                  <MaterialIcons name="check" size={20} color="#FF7800" />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const renderQuestionTypeDropdown = () => {
    const currentQuestion = questions[currentQuestionIndex];
    const selectedQuestionType = questionTypes.find(qt => qt.id === currentQuestion.questionType);

    return (
      <View style={styles.dropdownContainer}>
        <TouchableOpacity 
          style={styles.questionTypeDropdown}
          onPress={() => {
            closeAllDropdowns();
            setShowQuestionTypeDropdown(!showQuestionTypeDropdown);
          }}
        >
          <MaterialCommunityIcons 
            name={selectedQuestionType?.icon} 
            size={20} 
            color="#FF7800" 
          />
          <Text style={styles.questionTypeDropdownText}>
            {selectedQuestionType?.name}
          </Text>
          <MaterialIcons 
            name={showQuestionTypeDropdown ? "keyboard-arrow-up" : "keyboard-arrow-down"} 
            size={24} 
            color="#aaa" 
          />
        </TouchableOpacity>

        {showQuestionTypeDropdown && (
          <View style={[styles.dropdownOptions, styles.questionTypeOptions]}>
            <ScrollView 
              style={styles.dropdownScrollView}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
            >
              {questionTypes.map((questionType) => (
                <TouchableOpacity
                  key={questionType.id}
                  style={[
                    styles.questionTypeOption,
                    currentQuestion.questionType === questionType.id && styles.selectedQuestionTypeOption
                  ]}
                  onPress={() => {
                    const updatedQuestions = [...questions];
                    updatedQuestions[currentQuestionIndex] = {
                      ...updatedQuestions[currentQuestionIndex],
                      questionType: questionType.id
                    };
                    setQuestions(updatedQuestions);
                    setShowQuestionTypeDropdown(false);
                  }}
                >
                  <MaterialCommunityIcons 
                    name={questionType.icon} 
                    size={20} 
                    color={currentQuestion.questionType === questionType.id ? "#FF7800" : "#666"} 
                    style={styles.questionTypeIcon}
                  />
                  <View style={styles.questionTypeInfo}>
                    <Text style={[
                      styles.questionTypeName,
                      currentQuestion.questionType === questionType.id && styles.selectedQuestionTypeName
                    ]}>
                      {questionType.name}
                    </Text>
                    <Text style={styles.questionTypeDescription}>
                      {questionType.description}
                    </Text>
                  </View>
                  {currentQuestion.questionType === questionType.id && (
                    <MaterialIcons name="check" size={20} color="#FF7800" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };

  const optionBadgeColors = ['#00A0FF', '#33C37D', '#8B4DFF', '#FF94B0', '#FFB84D', '#7FB3FF'];

  // ==================== RENDER ====================
  return (
    <View style={styles.container}>
      
      {/* Back Button */}
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <MaterialIcons name="arrow-back" size={28} color="#444" />
      </TouchableOpacity>

      {/* Main Scrollable Content */}
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >

        {/* HEADER CONTENT */}
        <View style={styles.header}>
          <View style={styles.largeIconContainer}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={50} color="#fff" />
          </View>
          <Text style={styles.mainHeading}>Create New Survey</Text>
          <Text style={styles.descriptionText}>
            Build powerful, beautiful forms that engage your audience and collect meaningful data.
          </Text>
          {draftId && (
            <View style={styles.draftIndicator}>
              <MaterialIcons name="edit" size={16} color="#fff" />
              <Text style={styles.draftIndicatorText}>
                Editing Draft #{getDraftDisplayText()}
              </Text>
            </View>
          )}
        </View>

        {/* BASIC INFORMATION SECTION */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="information" size={24} color="#FF7800" />
            <View style={styles.sectionHeaderText}>
              <Text style={styles.sectionTitle}>Basic Information</Text>
              <Text style={styles.sectionSubtitle}>Set the foundation of your form</Text>
            </View>
          </View>

          {/* Form Heading */}
          <Text style={styles.inputLabel}>
            Form Heading {validationErrors.formHeading && <Text style={styles.requiredAsterisk}>*</Text>}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              validationErrors.formHeading && styles.errorInput
            ]}
            placeholder="Enter form title"
            placeholderTextColor="#aaa"
            value={formHeading}
            onChangeText={setFormHeading}
          />
          {validationErrors.formHeading && (
            <Text style={styles.errorText}>Form heading cannot be empty</Text>
          )}

          {/* Form Description */}
          <Text style={styles.inputLabel}>
            Form Description {validationErrors.formDescription && <Text style={styles.requiredAsterisk}>*</Text>}
          </Text>
          <TextInput
            style={[
              styles.textInput, 
              styles.multilineInput,
              validationErrors.formDescription && styles.errorInput
            ]}
            placeholder="Describe the purpose of this form"
            placeholderTextColor="#aaa"
            multiline
            numberOfLines={4}
            value={formDescription}
            onChangeText={setFormDescription}
          />
          {validationErrors.formDescription && (
            <Text style={styles.errorText}>Form description cannot be empty</Text>
          )}
          
          {/* Select Category */}
          <Text style={styles.inputLabel}>
            Category {validationErrors.category && <Text style={styles.requiredAsterisk}>*</Text>}
          </Text>
          {renderDropdown(
            surveyCategories,
            selectedCategory,
            showCategoryDropdown,
            setShowCategoryDropdown,
            handleCategorySelect,
            "Select Category"
          )}
          {validationErrors.category && (
            <Text style={styles.errorText}>Please select a category</Text>
          )}

          {/* ADDED BACK: Estimated Time Section */}
          <View style={styles.settingsCard}>
            <View style={styles.settingsHeader}>
              <MaterialCommunityIcons name="timer-outline" size={22} color="#FF7800" />
              <Text style={styles.settingsTitle}>Estimated Completion Time</Text>
            </View>
            
            <Text style={styles.inputLabel}>Time Required (in minutes)</Text>
            <View style={styles.timeInputContainer}>
              <TextInput
                style={styles.timeInput}
                placeholder="Enter time in minutes"
                placeholderTextColor="#aaa"
                keyboardType="numeric"
                value={(estimatedTime / 60).toString()}
                onChangeText={(text) => {
                  const minutes = parseInt(text) || 0;
                  setEstimatedTime(Math.max(1, minutes) * 60);
                }}
              />
              <Text style={styles.timeUnit}>minutes</Text>
            </View>
            <Text style={styles.timeHint}>
              ⏱️ Estimated completion time: {Math.round(estimatedTime/60)} minutes
            </Text>
          </View>

          {/* Form Visibility & Filters */}
          <Text style={styles.inputLabel}>Form Visibility & Filters</Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Public Form</Text>
            <Text style={styles.switchDescription}>Accessible to everyone</Text>
            <Switch
              trackColor={{ false: "#767577", true: "#FFD464" }}
              thumbColor={isPublicForm ? "#FF7800" : "#f4f3f4"}
              onValueChange={handlePublicFormToggle}
              value={isPublicForm}
            />
          </View>

          {/* Demographic Filters Section */}
          <View style={[
            styles.nestedCard,
            isPublicForm && styles.lockedSection
          ]}>
            <View style={styles.sectionHeaderContainer}>
              <MaterialCommunityIcons name="account-filter" size={24} color="#FF7800" />
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Demographic Filters</Text>
                <Text style={styles.sectionSubtitle}>Narrowing form's reach by demographics</Text>
              </View>
              {isPublicForm && (
                <View style={styles.lockBadge}>
                  <MaterialIcons name="lock" size={16} color="#fff" />
                  <Text style={styles.lockText}>Locked</Text>
                </View>
              )}
            </View>

            {isPublicForm ? (
              <View style={styles.lockedMessageContainer}>
                <MaterialIcons name="info-outline" size={24} color="#FF7800" />
                <Text style={styles.lockedMessage}>
                  Demographic filters are disabled for public forms.
                </Text>
              </View>
            ) : (
              <>
                {/* Demographic Filter Rows */}
                <View style={styles.filterRow}>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Gender</Text>
                    {renderDropdown(
                      genderOptions,
                      selectedGender,
                      showGenderDropdown,
                      setShowGenderDropdown,
                      createDropdownHandler(setSelectedGender, setShowGenderDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Age Range</Text>
                    {renderDropdown(
                      ageOptions,
                      selectedAge,
                      showAgeDropdown,
                      setShowAgeDropdown,
                      createDropdownHandler(setSelectedAge, setShowAgeDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                </View>
                
                <View style={styles.filterRow}>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Marital Status</Text>
                    {renderDropdown(
                      maritalStatusOptions,
                      selectedMaritalStatus,
                      showMaritalStatusDropdown,
                      setShowMaritalStatusDropdown,
                      createDropdownHandler(setSelectedMaritalStatus, setShowMaritalStatusDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Location</Text>
                    {renderDropdown(
                      pakistanCities,
                      selectedLocation,
                      showLocationDropdown,
                      setShowLocationDropdown,
                      createDropdownHandler(setSelectedLocation, setShowLocationDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                </View>
                
                <View style={styles.filterRow}>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Education</Text>
                    {renderDropdown(
                      educationOptions,
                      selectedEducation,
                      showEducationDropdown,
                      setShowEducationDropdown,
                      createDropdownHandler(setSelectedEducation, setShowEducationDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Profession</Text>
                    {renderDropdown(
                      professionOptions,
                      selectedProfession,
                      showProfessionDropdown,
                      setShowProfessionDropdown,
                      createDropdownHandler(setSelectedProfession, setShowProfessionDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                </View>
                
                <View style={styles.filterRow}>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Salary Range</Text>
                    {renderDropdown(
                      salaryOptions,
                      selectedSalary,
                      showSalaryDropdown,
                      setShowSalaryDropdown,
                      createDropdownHandler(setSelectedSalary, setShowSalaryDropdown),
                      "Any",
                      isPublicForm
                    )}
                  </View>
                  <View style={styles.filterInputGroup}>
                    <Text style={styles.filterLabel}>Interest & Hobbies</Text>
                    <View style={styles.dropdownContainer}>
                      <TouchableOpacity 
                        style={[styles.dropdownInput, isPublicForm && styles.disabledDropdown]}
                        onPress={() => {
                          if (isPublicForm) return;
                          closeAllDropdowns();
                          setShowInterestsDropdown(!showInterestsDropdown);
                        }}
                        disabled={isPublicForm}
                      >
                        <Text style={[
                          selectedInterests.length > 0 ? styles.dropdownSelected : styles.dropdownPlaceholder,
                          isPublicForm && styles.disabledText
                        ]}>
                          {getSelectedInterestsDisplay()}
                        </Text>
                        <MaterialIcons 
                          name={showInterestsDropdown ? "keyboard-arrow-up" : "keyboard-arrow-down"} 
                          size={24} 
                          color={isPublicForm ? "#ccc" : "#aaa"} 
                        />
                      </TouchableOpacity>

                      {showInterestsDropdown && !isPublicForm && (
                        <View style={styles.dropdownOptions}>
                          <ScrollView 
                            style={styles.dropdownScrollView}
                            nestedScrollEnabled={true}
                            showsVerticalScrollIndicator={true}
                          >
                            {INTEREST_DATA.map((category) => (
                              <TouchableOpacity
                                key={category.id}
                                style={styles.dropdownOption}
                                onPress={() => handleMainCategorySelect(category)}
                              >
                                <Text style={styles.dropdownOptionText}>
                                  {category.name}
                                </Text>
                                <MaterialIcons name="chevron-right" size={20} color="#aaa" />
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}
                    </View>

                    {/* Selected Interests Chips */}
                    {selectedInterests.length > 0 && !isPublicForm && (
                      <View style={styles.selectedInterestsContainer}>
                        {selectedInterests.map((interest, index) => (
                          <View key={index} style={styles.interestChip}>
                            <Text style={styles.interestChipText}>{interest}</Text>
                            <TouchableOpacity onPress={() => removeInterest(interest)}>
                              <MaterialIcons name="close" size={16} color="#FF7800" />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        {/* QUESTION BUILDER SECTION */}
        <View style={[styles.sectionCard, {marginTop: 20}]}>
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="help-circle-outline" size={24} color="#FF7800" />
            <View style={styles.sectionHeaderText}>
              <Text style={styles.sectionTitle}>Question Builder</Text>
              <Text style={styles.sectionSubtitle}>Create and manage questions for your form</Text>
            </View>
            <TouchableOpacity style={styles.addQuestionTypeButton} onPress={addNewQuestion}>
              <Text style={styles.addQuestionTypeButtonText}>+ Question</Text>
            </TouchableOpacity>
          </View>

          {/* Question Navigation */}
          {questions.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.questionNavigation}>
              {questions.map((question, index) => {
                const hasErrors = validationErrors.questions[index];
                const isDuplicate = question.isDuplicate;
                const isAttentionCheck = question.isAttentionCheck;
                
                return (
                  <TouchableOpacity
                    key={question.id}
                    style={[
                      styles.questionNavItem,
                      currentQuestionIndex === index && styles.activeQuestionNavItem,
                      hasErrors && styles.errorQuestionNavItem
                    ]}
                    onPress={() => setCurrentQuestionIndex(index)}
                  >
                    <Text style={[
                      styles.questionNavText,
                      currentQuestionIndex === index && styles.activeQuestionNavText,
                      hasErrors && styles.errorQuestionNavText
                    ]}>
                      Q{index + 1}
                    </Text>
                    {hasErrors && (
                      <View style={styles.questionErrorDot} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Individual Question Card */}
          <View style={styles.questionCard}>
            
            <View style={styles.questionCardHeader}>
              <TouchableOpacity style={styles.dragHandle}>
                <MaterialIcons name="drag-handle" size={20} color="#ccc" />
              </TouchableOpacity>

              <View style={[
                styles.questionNumberSquare,
                validationErrors.questions[currentQuestionIndex] && styles.errorQuestionNumber
              ]}>
                <Text style={styles.questionNumber}>{currentQuestionIndex + 1}</Text>
              </View>

              <View style={styles.questionTitleContainer}>
                <Text style={styles.questionTitleText}>
                  Question {currentQuestionIndex + 1}
                </Text>
                <Text style={styles.questionRequiredText}>
                  {questions[currentQuestionIndex].isRequired ? 'Required question' : 'Optional question'}
                </Text>
              </View>

              {/* Delete Button */}
              <TouchableOpacity style={styles.deleteButton} onPress={() => removeQuestion(currentQuestionIndex)}>
                <MaterialIcons name="delete-outline" size={22} color="#888" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.questionTextInput,
                validationErrors.questions[currentQuestionIndex]?.text && styles.errorInput
              ]}
              placeholder="Enter your question"
              placeholderTextColor="#aaa"
              value={questions[currentQuestionIndex].questionText}
              onChangeText={updateQuestionText}
            />
            {validationErrors.questions[currentQuestionIndex]?.text && (
              <Text style={styles.errorText}>Question cannot be empty</Text>
            )}
            
            {/* Question Type Dropdown */}
            <Text style={styles.inputLabel}>Question Type</Text>
            {renderQuestionTypeDropdown()}

            {/* Options */}
            {['multiple_choice', 'checkboxes', 'dropdown'].includes(questions[currentQuestionIndex].questionType) && (
              <>
                <Text style={styles.inputLabel}>
                  Options {validationErrors.questions[currentQuestionIndex]?.options && <Text style={styles.requiredAsterisk}>*</Text>}
                </Text>
                {validationErrors.questions[currentQuestionIndex]?.options && (
                  <Text style={styles.errorText}>All options must be filled</Text>
                )}
                {questions[currentQuestionIndex].options.map((option, optionIndex) => {
                  const letter = String.fromCharCode(65 + optionIndex);
                  const badgeColor = optionBadgeColors[optionIndex % optionBadgeColors.length];
                  const isEmptyOption = !option.trim();
                  
                  return (
                    <View key={optionIndex} style={[
                      styles.optionRow,
                      isEmptyOption && validationErrors.questions[currentQuestionIndex]?.options && styles.errorOptionRow
                    ]}>
                      <View style={[styles.optionBadge, { backgroundColor: badgeColor }]}>
                        <Text style={styles.optionBadgeText}>{letter}</Text>
                      </View>
                      <TextInput 
                        style={[
                          styles.optionInput,
                          isEmptyOption && validationErrors.questions[currentQuestionIndex]?.options && styles.errorInput
                        ]} 
                        placeholder={`Option ${optionIndex + 1}`} 
                        placeholderTextColor="#aaa"
                        value={option}
                        onChangeText={(text) => updateOptionText(optionIndex, text)}
                      />
                      {questions[currentQuestionIndex].options.length > 1 && (
                        <TouchableOpacity onPress={() => removeOption(optionIndex)} style={styles.optionRemoveButton}>
                          <MaterialIcons name="close" size={20} color="#aaa" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
                
                <TouchableOpacity style={styles.addOptionButtonDashed} onPress={addNewOption}>
                  <Text style={styles.addOptionTextDashed}>+ Add Option</Text>
                </TouchableOpacity>
              </>
            )}

            {/* Question Settings */}
            <Text style={[styles.inputLabel, { marginTop: 10 }]}>Question Settings</Text>
            <View style={styles.questionSettingsBox}>
              <View style={styles.settingsRow}>
                <View>
                  <Text style={styles.settingsLabel}>Required Question</Text>
                  <Text style={styles.settingsSubLabel}>Users must answer this</Text>
                </View>
                <Switch
                  trackColor={{ false: "#767577", true: "#FFD464" }}
                  thumbColor={questions[currentQuestionIndex].isRequired ? "#FF7800" : "#f4f3f4"}
                  onValueChange={toggleQuestionRequired}
                  value={questions[currentQuestionIndex].isRequired}
                />
              </View>

              {/* Image/Icon preview */}
              {questions[currentQuestionIndex].media ? (
                <View style={styles.mediaPreviewRow}>
                  {questions[currentQuestionIndex].media.type === 'image' ? (
                    <Image source={{ uri: questions[currentQuestionIndex].media.uri }} style={styles.mediaPreviewImage} />
                  ) : (
                    <View style={[styles.iconPreviewBox, { backgroundColor: questions[currentQuestionIndex].media.iconColor || '#eee' }]}>
                      <MaterialCommunityIcons name={questions[currentQuestionIndex].media.iconName || 'image-outline'} size={28} color="#fff" />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{ fontWeight: '600' }}>
                      {questions[currentQuestionIndex].media.type === 'image' ? 'Image attached' : 'Icon attached'}
                    </Text>
                    <View style={{ flexDirection: 'row', marginTop: 8 }}>
                      <TouchableOpacity style={[styles.changeMediaButton, { marginLeft: 8 }]} onPress={removeMediaFromCurrentQuestion}>
                        <Text style={[styles.changeMediaButtonText, { color: '#FF6B6B' }]}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : (
                <TouchableOpacity style={styles.addImageButtonDashed} onPress={openImageIconAction}>
                  <MaterialIcons name="image" size={18} color="#888" />
                  <Text style={styles.addImageButtonText}>Add image or icon</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Add new question button */}
          <TouchableOpacity style={styles.addNewQuestionButton} onPress={addNewQuestion}>
            <MaterialIcons name="add" size={24} color="#fff" />
            <Text style={styles.addNewQuestionButtonText}>Add New Question</Text>
          </TouchableOpacity>
        </View>

        {/* BOTTOM ACTIONS */}
        <View style={styles.bottomActionsContainer}>
          <TouchableOpacity 
            style={[styles.previewButton, isSaving && styles.disabledButton]} 
            onPress={handlePreview}
            disabled={isSaving}
          >
            <MaterialIcons name="visibility" size={20} color="#666" />
            <Text style={styles.previewButtonText}>
              {isSaving ? 'Saving...' : 'Preview Form'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.saveDraftButton, isSaving && styles.disabledButton]} 
            onPress={handleSaveDraft}
            disabled={isSaving}
          >
            <MaterialCommunityIcons name="content-save-outline" size={20} color="#FF7800" />
            <Text style={styles.saveDraftButtonText}>
              {isSaving ? 'Saving...' : draftId ? 'Update Draft' : 'Save as Draft'}
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* SubCategory Selection Modal */}
      <Modal
        visible={showSubCategoryModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowSubCategoryModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowSubCategoryModal(false)} style={styles.modalCloseButton}>
              <MaterialIcons name="arrow-back" size={28} color="#333" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Select {selectedMainCategory?.name} Interests</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {selectedMainCategory?.subCategories.map((subCategory, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.subCategoryItem,
                  isSubCategorySelected(subCategory) && styles.subCategoryItemSelected
                ]}
                onPress={() => handleSubCategorySelect(subCategory)}
              >
                <MaterialIcons
                  name={isSubCategorySelected(subCategory) ? 'check-circle' : 'radio-button-unchecked'}
                  size={20}
                  color={isSubCategorySelected(subCategory) ? '#FF7800' : '#999'}
                  style={{ marginRight: 10 }}
                />
                <Text style={[
                  styles.subCategoryText,
                  isSubCategorySelected(subCategory) && styles.subCategoryTextSelected
                ]}>
                  {subCategory}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity 
            onPress={() => setShowSubCategoryModal(false)} 
            style={styles.modalDoneButton}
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
        </View>
      </Modal>

      {/* Action Modal: Choose Image / Icon / Remove */}
      <Modal
        visible={showImageIconActionModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowImageIconActionModal(false)}
      >
        <View style={styles.actionModalOverlay}>
          <View style={styles.actionModal}>
            <TouchableOpacity style={styles.actionItem} onPress={pickImageFromLibrary}>
              <MaterialIcons name="photo-library" size={22} color="#FF7800" />
              <Text style={styles.actionText}>Choose Image</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionItem} onPress={openIconPicker}>
              <MaterialCommunityIcons name="emoticon-outline" size={22} color="#8B4DFF" />
              <Text style={styles.actionText}>Choose Icon</Text>
            </TouchableOpacity>
            {questions[currentQuestionIndex].media && (
              <TouchableOpacity style={styles.actionItem} onPress={removeMediaFromCurrentQuestion}>
                <MaterialIcons name="delete-outline" size={22} color="#FF6B6B" />
                <Text style={[styles.actionText, { color: '#FF6B6B' }]}>Remove Attachment</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.actionItem, { marginTop: 8 }]} onPress={() => setShowImageIconActionModal(false)}>
              <Text style={[styles.actionText, { color: '#666' }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Icon Picker Modal */}
      <Modal
        visible={showIconPickerModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowIconPickerModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowIconPickerModal(false)} style={styles.modalCloseButton}>
              <MaterialIcons name="arrow-back" size={28} color="#333" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Choose an icon</Text>
            <View style={{ width: 28 }} />
          </View>

          <View style={{ paddingHorizontal: 10 }}>
            <Text style={{ marginBottom: 12, color: '#666' }}>Tap an icon to select it for this question.</Text>
            <View style={styles.iconGrid}>
              {ICON_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.name}
                  style={styles.iconOption}
                  onPress={() => setIconForCurrentQuestion(opt.name, opt.color)}
                >
                  <View style={[styles.iconOptionPreview, { backgroundColor: opt.color }]}>
                    <MaterialCommunityIcons name={opt.name} size={26} color="#fff" />
                  </View>
                  <Text style={styles.iconOptionLabel}>{opt.name.replace(/-outline$/, '')}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ==================== STYLES ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F4E6',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    zIndex: 10,
    padding: 5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 70,
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 10,
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 20,
  },
  largeIconContainer: {
    backgroundColor: '#FF7800',
    width: 80,
    height: 80,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
    elevation: 5,
  },
  mainHeading: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  descriptionText: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  draftIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF7800',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 10,
  },
  draftIndicatorText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 5,
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    elevation: 3,
    marginTop: 10,
  },
  sectionHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionHeaderText: {
    marginLeft: 10,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  addQuestionTypeButton: {
    backgroundColor: '#FF7800',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
  },
  addQuestionTypeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 8,
    marginTop: 15,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#f9f9f9',
  },
  multilineInput: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  // ADDED BACK: Estimated Time Styles
  settingsCard: {
    backgroundColor: '#FFF8F1',
    borderRadius: 10,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#FFE0C0',
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  settingsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 10,
  },
  timeInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#f9f9f9',
    marginTop: 8,
  },
  timeInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 12,
    color: '#333',
  },
  timeUnit: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  timeHint: {
    fontSize: 12,
    color: '#FF7800',
    marginTop: 4,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  switchDescription: {
    fontSize: 14,
    color: '#666',
    marginRight: 10,
  },
  nestedCard: {
    backgroundColor: '#F8F8F8',
    borderRadius: 10,
    padding: 15,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#eee',
    position: 'relative',
    zIndex: 1,
  },
  lockedSection: {
    backgroundColor: '#f8f8f8',
    borderColor: '#e0e0e0',
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF7800',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  lockText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  lockedMessageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF2E6',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFD464',
  },
  lockedMessage: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#FF7800',
    lineHeight: 18,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  filterInputGroup: {
    flex: 1,
    marginRight: 8,
    marginLeft: 8,
    position: 'relative',
  },
  filterLabel: {
    fontSize: 12,
    color: '#333',
    marginBottom: 5,
    fontWeight: 'bold',
  },
  selectedInterestsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  interestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF2E6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
    marginRight: 8,
    marginBottom: 5,
    borderWidth: 1,
    borderColor: '#FFD464',
  },
  interestChipText: {
    fontSize: 12,
    color: '#FF7800',
    marginRight: 5,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F8F4E6',
    paddingHorizontal: 20,
    paddingTop: 50,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalCloseButton: {
    padding: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
  },
  modalContent: {
    paddingBottom: 20,
  },
  subCategoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 15,
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#eee',
  },
  subCategoryItemSelected: {
    backgroundColor: '#FFF2E6',
    borderColor: '#FFD464',
  },
  subCategoryText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  subCategoryTextSelected: {
    color: '#FF7800',
    fontWeight: '500',
  },
  modalDoneButton: {
    marginTop: 20,
    marginBottom: 30,
  },
  saveButtonGradient: {
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  questionNavigation: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  questionNavItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeQuestionNavItem: {
    backgroundColor: '#FF7800',
  },
  questionNavText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  activeQuestionNavText: {
    color: '#fff',
  },
  questionNavIcon: {
    marginLeft: 4,
  },
  questionCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginTop: 20,
    elevation: 3,
    borderWidth: 1.2,
    borderColor: '#F2ECE6',
  },
  questionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  dragHandle: {
    paddingRight: 8,
    paddingVertical: 2,
  },
  questionNumberSquare: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FF7800',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  questionTitleContainer: {
    flex: 1,
  },
  questionTitleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222',
  },
  questionRequiredText: {
    fontSize: 12,
    color: '#666',
  },
  deleteButton: {
    paddingLeft: 12,
  },
  questionTextInput: {
    borderWidth: 1,
    borderColor: '#EEE',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    backgroundColor: '#fff',
  },
  optionBadge: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionBadgeText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  optionInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    paddingVertical: 5,
  },
  optionRemoveButton: {
    marginLeft: 10,
  },
  addOptionButtonDashed: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#DDD',
    borderRadius: 12,
    backgroundColor: '#FFF',
  },
  addOptionTextDashed: {
    fontSize: 16,
    color: '#666',
  },
  questionSettingsBox: {
    marginTop: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    elevation: 1,
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  settingsLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222',
  },
  settingsSubLabel: {
    fontSize: 12,
    color: '#666',
  },
  addImageButtonDashed: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DDD',
    borderRadius: 10,
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  addImageButtonText: {
    marginLeft: 8,
    color: '#666',
  },
  mediaPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 10,
    backgroundColor: '#fff',
    marginBottom: 12,
    overflow: 'hidden',
  },
  mediaPreviewImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#eee'
  },
  iconPreviewBox: {
    width: 64,
    height: 64,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  changeMediaButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 72,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF2E6',
    borderWidth: 1,
    borderColor: '#FFD464',
    flexShrink: 0,
  },
  changeMediaButtonText: {
    color: '#FF7800',
    fontWeight: '700',
    fontSize: 14,
  },
  addNewQuestionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF7800',
    borderRadius: 15,
    paddingVertical: 15,
    marginTop: 20,
    elevation: 3,
  },
  addNewQuestionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
    marginLeft: 10,
  },
  bottomActionsContainer: {
    marginBottom: 20,
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 15,
    paddingVertical: 15,
    marginTop: 20,
    borderWidth: 1.5,
    borderColor: '#FFD464',
    elevation: 1,
  },
  disabledButton: {
    opacity: 0.6,
  },
  previewButtonText: {
    color: '#666',
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 10,
  },
  saveDraftButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 15,
    paddingVertical: 15,
    marginTop: 15,
    borderWidth: 1.5,
    borderColor: '#FFD464',
    elevation: 1,
  },
  saveDraftButtonText: {
    color: '#FF7800',
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 10,
  },
  actionModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  actionModal: {
    backgroundColor: '#fff',
    padding: 16,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#222'
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between'
  },
  iconOption: {
    width: '30%',
    marginBottom: 18,
    alignItems: 'center'
  },
  iconOptionPreview: {
    width: 64,
    height: 64,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  iconOptionLabel: {
    marginTop: 8,
    color: '#666',
    fontSize: 12,
    textAlign: 'center'
  },
  requiredAsterisk: {
    color: '#FF6B6B',
    fontWeight: 'bold',
  },
  errorInput: {
    borderColor: '#FF6B6B',
    backgroundColor: '#FFF5F5',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
    fontWeight: '500',
  },
  errorQuestionNavItem: {
    borderColor: '#FF6B6B',
    borderWidth: 1,
  },
  errorQuestionNavText: {
    color: '#FF6B6B',
  },
  errorQuestionNumber: {
    backgroundColor: '#FF6B6B',
  },
  errorOptionRow: {
    borderColor: '#FF6B6B',
    backgroundColor: '#FFF5F5',
  },
  questionErrorDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6B6B',
  },
  dropdownContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  dropdownInput: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#f9f9f9',
    zIndex: 100,
  },
  disabledDropdown: {
    backgroundColor: '#f0f0f0',
    borderColor: '#e0e0e0',
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: '#aaa',
  },
  dropdownSelected: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  disabledText: {
    color: '#999',
  },
  dropdownOptions: {
    position: 'absolute',
    top: 55,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    maxHeight: 200,
    elevation: 10,
    zIndex: 1000,
  },
  dropdownScrollView: {
    maxHeight: 198,
  },
  dropdownOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  selectedDropdownOption: {
    backgroundColor: '#FFF2E6',
  },
  dropdownOptionText: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  selectedDropdownOptionText: {
    color: '#FF7800',
    fontWeight: '500',
  },
  questionTypeDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD464',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fff',
    marginBottom: 15,
    justifyContent: 'space-between',
  },
  questionTypeDropdownText: {
    flex: 1,
    fontSize: 16,
    color: '#FF7800',
    marginLeft: 10,
  },
  questionTypeOptions: {
    maxHeight: 300,
  },
  questionTypeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  selectedQuestionTypeOption: {
    backgroundColor: '#FFF2E6',
  },
  questionTypeIcon: {
    marginRight: 12,
  },
  questionTypeInfo: {
    flex: 1,
  },
  questionTypeName: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
    marginBottom: 2,
  },
  selectedQuestionTypeName: {
    color: '#FF7800',
  },
  questionTypeDescription: {
    fontSize: 12,
    color: '#666',
  },
});

export default CreateNewSurveyScreen;