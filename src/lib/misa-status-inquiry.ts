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
