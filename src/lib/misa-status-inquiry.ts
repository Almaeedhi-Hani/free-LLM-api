import {isWhitelistedOfficial} from './source-policy';

const statusInquiry={
 url:'https://my.gov.sa/en/services/969688',
 heading:'Check your MISA registration status',
 description:'Already registered? Use the Ministry’s official inquiry to check your status and registered activities. The service asks you to sign in.',
 label:'Open the official MISA registration inquiry',
} as const;

export function misaStatusInquiry(lang:string,slug:string|undefined,domains:string[]|null){
 return lang==='en'&&slug==='misa-license-verification-guide'&&domains!==null&&isWhitelistedOfficial(statusInquiry.url,domains)?statusInquiry:null;
}

// Use the Ministry page rather than linking a domain excluded by the citation policy.
const registrationCheck={
 url:'https://misa.gov.sa/activities/laws-regulations-copy/',
 heading:'Verify a MISA registration number',
 description:'On the Ministry’s website, find Resources near the foot of the page and choose Investment Registration Check. Enter the number on the certificate and select Validate.',
 label:'Go to the Ministry of Investment website',
} as const;

export function misaRegistrationCheck(lang:string,slug:string|undefined,domains:string[]|null){
 return lang==='en'&&slug==='misa-license-verification-guide'&&domains!==null&&
  isWhitelistedOfficial(registrationCheck.url,domains)?registrationCheck:null;
}
