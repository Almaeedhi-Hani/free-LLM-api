import {isDisplayable,isWhitelistedOfficial} from './source-policy';

const statusInquiry={
 url:'https://my.gov.sa/en/services/969688',
 heading:'Check your MISA registration status',
 description:'Already registered? Use the Ministry’s official inquiry to check your status and registered activities. The service asks you to sign in.',
 label:'Open the official MISA registration inquiry',
} as const;

export function misaStatusInquiry(lang:string,slug:string|undefined,domains:string[]|null){
 return lang==='en'&&slug==='misa-license-verification-guide'&&domains!==null&&isWhitelistedOfficial(statusInquiry.url,domains)?statusInquiry:null;
}

// The MISA resources page links this exact endpoint as "Investment Registration Check".
const ministrySource='https://misa.gov.sa/activities/laws-regulations-copy/';
const registrationCheck={
 url:'https://eservices.investsaudi.sa/verify',
 heading:'Verify a MISA registration number',
 description:'Have a registration number from a MISA certificate? Enter it in the Ministry’s verification form and select Validate. This is separate from checking your own registration status.',
 label:'Open the official MISA verification form',
} as const;

export function misaRegistrationCheck(lang:string,slug:string|undefined,domains:string[]|null){
 return lang==='en'&&slug==='misa-license-verification-guide'&&domains!==null&&
  isWhitelistedOfficial(ministrySource,domains)&&isDisplayable(registrationCheck.url,domains)?registrationCheck:null;
}
