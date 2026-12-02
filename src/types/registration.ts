export interface PlayerRegistrationData {
  districtId: string;
  talukId: string;
  taluk: string;
  pincode: string;
  fullName: string;
  fatherName: string;
  gender: string;
  dob: string;
  age: number;
  bloodGroup: string;
  mobileNumber: string;
  alternateMobileNumber: string;
  email: string;
  aadhaarNumber: string;
  address: string;
  city: string;
  state: string;
  addressPincode: string;
  nationality: string;
  annualIncome: number | string;
  isBPL: boolean;
  institutionType: string;
  degreeDepartment: string;
  schoolName: string;
  grade: string;
  areaOfInterest: string;
  areaOfStudy: string;
  preferLocation: string;
  /** Organization (club), optional */
  clubId?: string;
  /** Current coach (a registered coach), required */
  coachId?: string;
  /** The coach who first trained the player, by name, required */
  rootCoach: string;
  /** Who the player plays for */
  representing: "DISTRICT" | "UNIT";
  representingDistrictId: string;
  representingUnit: string;
  profilePhoto?: string;
  incomeProof?: string;
  bplProof?: string;
  agreedToTerms: boolean;
}

export interface ClubRegistrationData {
  districtId: string;
  talukId: string;
  taluk: string;
  clubName: string;
  mobileNumber: string;
  email: string;
  pincode: string;
  address1: string;
  address2: string;
  president: string;
  secretary: string;
  coach: string;
  noOfStudents: string;
  maleStudents: string;
  femaleStudents: string;
  age6to11Male: string;
  age6to11Female: string;
  age12to18Male: string;
  age12to18Female: string;
  age16AboveMale: string;
  age16AboveFemale: string;
  agreedToTerms: boolean;
  profilePhoto?: string;
  nationality: string;
}

export interface CoachRegistrationData {
  districtId: string;
  talukId: string;
  taluk: string;
  pincode: string;
  fullName: string;
  fatherName: string;
  gender: string;
  dob: string;
  age: number;
  bloodGroup: string;
  mobileNumber: string;
  alternateMobileNumber?: string;
  email: string;
  aadhaarNumber: string;
  historyInJudo: string;
  historyInOtherMartial: string;
  presentGradeInJudo: string;
  coachName?: string;
  refereeName?: string;
  deptName?: string;
  contactPersonDept?: string;
  addressDept?: string;
  employmentType?: string;
  companyName?: string;
  designation?: string;
  clubId?: string;
  profilePhoto?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  addressPincode: string;
  nationality: string;
  agreedToTerms: boolean;
}

export interface MemberRegistrationData {
  districtId: string;
  talukId: string;
  taluk: string;
  pincode: string;
  fullName: string;
  fatherName: string;
  dob: string;
  bloodGroup: string;
  gender: string;
  addressLine1: string;
  addressLine2?: string;
  addressPincode: string;
  city: string;
  mobileNumber: string;
  alternateMobileNumber: string;
  email: string;
  aadhaarNumber: string;
  employmentType?: string;
  companyName?: string;
  designation?: string;
  profilePhoto?: string;
  nationality: string;
  agreedToTerms: boolean;
}
