/**
 * مدرسة جمال عبد الناصر الثانوية العسكرية بدسوق
 * ملف الإعدادات والبيانات الأولية - مخصص لطلاب الصف الثالث الثانوي
 */

const DEFAULT_CONFIG = {
  schoolName: "مدرسة جمال عبد الناصر الثانوية العسكرية بدسوق",
  academicYear: "2024 / 2025",
  adminName: "أ/ محمود عبد العزيز (مسؤول الكنترول وشؤون الطلاب)",
  adminPhone: "01001234567",
  targetGrade: "الصف الثالث الثانوي",
  adminPin: "123456",
  allowMultipleSubmissionsDefault: false,
};

// قائمة طلاب استرشادية مبدئية للصف الثالث الثانوي
const INITIAL_STUDENTS = [
  {
    nationalId: "30501011234567",
    name: "أحمد محمد محمود علي",
    studentCode: "NASSER-3001",
    grade: "الصف الثالث الثانوي",
    studySystem: "منتظم",
    branch: "علمي علوم",
    phone1: "01012345678",
    phone2: "01123456789",
    fatherJob: "مهندس مدني",
    address: "دسوق - شارع الجمهورية - عمارة 15",
    status: "submitted",
    isLocked: true,
    submittedAt: "2024-10-15 11:30 ص"
  },
  {
    nationalId: "30505122345678",
    name: "محمود حسن إبراهيم خليل",
    studentCode: "NASSER-3002",
    grade: "الصف الثالث الثانوي",
    studySystem: "خدمات",
    branch: "علمي رياضة",
    phone1: "01234567890",
    phone2: "01098765432",
    fatherJob: "طبيب بشري",
    address: "دسوق - حي الزهور - بجوار المسجد الكبير",
    status: "submitted",
    isLocked: true,
    submittedAt: "2024-10-16 02:15 م"
  },
  {
    nationalId: "30508203456789",
    name: "عمر خالد عبد الرحمن يوسف",
    studentCode: "NASSER-3003",
    grade: "الصف الثالث الثانوي",
    studySystem: "",
    branch: "",
    phone1: "",
    phone2: "",
    fatherJob: "",
    address: "",
    status: "pending",
    isLocked: false,
    submittedAt: ""
  },
  {
    nationalId: "30511154567890",
    name: "زياد طارق سعيد عبد الله",
    studentCode: "NASSER-3004",
    grade: "الصف الثالث الثانوي",
    studySystem: "",
    branch: "",
    phone1: "",
    phone2: "",
    fatherJob: "",
    address: "",
    status: "pending",
    isLocked: false,
    submittedAt: ""
  },
  {
    nationalId: "30502055678901",
    name: "يوسف مصطفى كامل السيد",
    studentCode: "NASSER-3005",
    grade: "الصف الثالث الثانوي",
    studySystem: "منتظم",
    branch: "أدبي",
    phone1: "01555566778",
    phone2: "01288899001",
    fatherJob: "معلم لغة عربية",
    address: "دسوق - شارع النصر - برج السلام",
    status: "submitted",
    isLocked: true,
    submittedAt: "2024-10-18 09:40 ص"
  }
];
