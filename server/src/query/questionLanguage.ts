// Normalize supported banking vocabulary before the allow-listed report planner runs.
const VOCABULARY: Readonly<Record<string, string>> = {
  'ग्राहक': 'customers', 'ग्राहकों': 'customers', 'कस्टमर': 'customers', 'कस्टमर्स': 'customers',
  grahak: 'customers', grahakon: 'customers',
  'लेनदेन': 'transactions', 'लेन-देन': 'transactions', 'लेन देन': 'transactions',
  'ट्रांजैक्शन': 'transactions', 'ट्रांजेक्शन': 'transactions', lenden: 'transactions',
  'कुल': 'total', kul: 'total', 'कितने': 'how many', kitne: 'how many',
  'राशि': 'value', 'मूल्य': 'value', 'संख्या': 'count',
  'शीर्ष': 'top', 'टॉप': 'top', 'सबसे अधिक': 'highest', 'सबसे ज्यादा': 'highest',
  'सबसे ज़्यादा': 'highest', 'sabse zyada': 'highest',
  'शाखा': 'branches', 'शाखाएँ': 'branches', 'शाखाओं': 'branches', shakha: 'branches',
  'अस्वीकृति': 'rejection', 'रिजेक्शन': 'rejection', aswikriti: 'rejection',
  'दर': 'rate', dar: 'rate',
  'मासिक': 'monthly', 'महीनेवार': 'monthly', 'हर महीने': 'monthly',
  'पिछले महीने': 'last month', 'पिछले साल': 'last year',
  'pichle mahine': 'last month', 'इस महीने': 'this month',
  'ऑनबोर्डिंग': 'onboarding', 'आवेदन': 'applications', 'आवेदनों': 'applications',
  'ग्राहक वर्ग': 'segment', 'ग्राहक खंड': 'segment', 'सेगमेंट': 'segment',
  'रिटेल': 'retail', 'एसएमई': 'sme', 'तुलना': 'compare',
  'एक': '1', 'दो': '2', 'तीन': '3', 'चार': '4', 'पाँच': '5', 'पांच': '5',
  'छह': '6', 'सात': '7', 'आठ': '8', 'नौ': '9', 'दस': '10',
  teen: '3', chaar: '4', paanch: '5', panch: '5', das: '10',
  'दिखाएँ': '', 'दिखाएं': '', 'दिखाओ': '', dikhao: '', dikhaye: '',
  'बताएँ': '', 'बताएं': '', 'बताओ': '', batao: '',
  'क्या है': '', 'कितनी है': '', 'किसकी': '', 'हैं': '', 'है': '',
  'और': '', 'की': '', 'के': '', 'का': '', 'में': '', 'अनुसार': '', 'के हिसाब से': '',
  'सूची': 'list', 'सभी': 'all',
};

const escapes = /[.*+?^$\{\}()|[\]\\]/g;
const phrases = Object.keys(VOCABULARY).sort((a, b) => b.length - a.length);
const vocabularyPattern = new RegExp(
  '(?<![\\p{L}\\p{M}\\p{N}])(?:' +
    phrases.map((phrase) => phrase.replace(escapes, '\\$&')).join('|') +
    ')(?![\\p{L}\\p{M}\\p{N}])',
  'gu',
);

export function normalizeQuestion(question: string): string {
  return question.normalize('NFKC').toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - '०'.charCodeAt(0)))
    .replace(vocabularyPattern, (phrase) => VOCABULARY[phrase])
    .trim()
    .replace(/[?.!।]+$/, '')
    .trim()
    .replace(/\s+/g, ' ');
}
