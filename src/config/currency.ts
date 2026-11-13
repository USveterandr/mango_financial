// Multi-currency support with 210+ countries
// Detects currency from user's device locale, timezone, and geolocation

export interface CurrencyInfo {
  code: string;
  symbol: string;
  locale: string;
  name: string;
  flag?: string;
}

export interface CountryInfo {
  code: string;
  name: string;
  currency: string;
  flag: string;
  locale: string;
}

// Complete list of all countries with their currencies
export const ALL_COUNTRIES: CountryInfo[] = [
  // North America
  { code: 'US', name: 'United States', currency: 'USD', flag: '🇺🇸', locale: 'en-US' },
  { code: 'CA', name: 'Canada', currency: 'CAD', flag: '🇨🇦', locale: 'en-CA' },
  { code: 'MX', name: 'Mexico', currency: 'MXN', flag: '🇲🇽', locale: 'es-MX' },
  { code: 'GT', name: 'Guatemala', currency: 'GTQ', flag: '🇬🇹', locale: 'es-GT' },
  { code: 'BZ', name: 'Belize', currency: 'BZD', flag: '🇧🇿', locale: 'en-BZ' },
  { code: 'HN', name: 'Honduras', currency: 'HNL', flag: '🇭🇳', locale: 'es-HN' },
  { code: 'SV', name: 'El Salvador', currency: 'USD', flag: '🇸🇻', locale: 'es-SV' },
  { code: 'NI', name: 'Nicaragua', currency: 'NIO', flag: '🇳🇮', locale: 'es-NI' },
  { code: 'CR', name: 'Costa Rica', currency: 'CRC', flag: '🇨🇷', locale: 'es-CR' },
  { code: 'PA', name: 'Panama', currency: 'USD', flag: '🇵🇦', locale: 'es-PA' },
  { code: 'CU', name: 'Cuba', currency: 'CUP', flag: '🇨🇺', locale: 'es-CU' },
  { code: 'JM', name: 'Jamaica', currency: 'JMD', flag: '🇯🇲', locale: 'en-JM' },
  { code: 'HT', name: 'Haiti', currency: 'HTG', flag: '🇭🇹', locale: 'fr-HT' },
  { code: 'DO', name: 'Dominican Republic', currency: 'DOP', flag: '🇩🇴', locale: 'es-DO' },
  { code: 'PR', name: 'Puerto Rico', currency: 'USD', flag: '🇵🇷', locale: 'es-PR' },
  { code: 'TT', name: 'Trinidad and Tobago', currency: 'TTD', flag: '🇹🇹', locale: 'en-TT' },
  { code: 'BB', name: 'Barbados', currency: 'BBD', flag: '🇧🇧', locale: 'en-BB' },
  { code: 'BS', name: 'Bahamas', currency: 'BSD', flag: '🇧🇸', locale: 'en-BS' },
  { code: 'LC', name: 'Saint Lucia', currency: 'XCD', flag: '🇱🇨', locale: 'en-LC' },
  { code: 'GD', name: 'Grenada', currency: 'XCD', flag: '🇬🇩', locale: 'en-GD' },
  { code: 'VC', name: 'Saint Vincent and the Grenadines', currency: 'XCD', flag: '🇻🇨', locale: 'en-VC' },
  { code: 'AG', name: 'Antigua and Barbuda', currency: 'XCD', flag: '🇦🇬', locale: 'en-AG' },
  { code: 'KN', name: 'Saint Kitts and Nevis', currency: 'XCD', flag: '🇰🇳', locale: 'en-KN' },
  { code: 'DM', name: 'Dominica', currency: 'XCD', flag: '🇩🇲', locale: 'en-DM' },
  { code: 'AI', name: 'Anguilla', currency: 'XCD', flag: '🇦🇮', locale: 'en-AI' },
  { code: 'BM', name: 'Bermuda', currency: 'BMD', flag: '🇧🇲', locale: 'en-BM' },
  { code: 'VG', name: 'British Virgin Islands', currency: 'USD', flag: '🇻🇬', locale: 'en-VG' },
  { code: 'KY', name: 'Cayman Islands', currency: 'KYD', flag: '🇰🇾', locale: 'en-KY' },
  { code: 'TC', name: 'Turks and Caicos Islands', currency: 'USD', flag: '🇹🇨', locale: 'en-TC' },
  { code: 'MS', name: 'Montserrat', currency: 'XCD', flag: '🇲🇸', locale: 'en-MS' },

  // South America
  { code: 'BR', name: 'Brazil', currency: 'BRL', flag: '🇧🇷', locale: 'pt-BR' },
  { code: 'AR', name: 'Argentina', currency: 'ARS', flag: '🇦🇷', locale: 'es-AR' },
  { code: 'CO', name: 'Colombia', currency: 'COP', flag: '🇨🇴', locale: 'es-CO' },
  { code: 'PE', name: 'Peru', currency: 'PEN', flag: '🇵🇪', locale: 'es-PE' },
  { code: 'VE', name: 'Venezuela', currency: 'VES', flag: '🇻🇪', locale: 'es-VE' },
  { code: 'CL', name: 'Chile', currency: 'CLP', flag: '🇨🇱', locale: 'es-CL' },
  { code: 'EC', name: 'Ecuador', currency: 'USD', flag: '🇪🇨', locale: 'es-EC' },
  { code: 'BO', name: 'Bolivia', currency: 'BOB', flag: '🇧🇴', locale: 'es-BO' },
  { code: 'PY', name: 'Paraguay', currency: 'PYG', flag: '🇵🇾', locale: 'es-PY' },
  { code: 'UY', name: 'Uruguay', currency: 'UYU', flag: '🇺🇾', locale: 'es-UY' },
  { code: 'GY', name: 'Guyana', currency: 'GYD', flag: '🇬🇾', locale: 'en-GY' },
  { code: 'SR', name: 'Suriname', currency: 'SRD', flag: '🇸🇷', locale: 'nl-SR' },

  // Europe
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', flag: '🇬🇧', locale: 'en-GB' },
  { code: 'DE', name: 'Germany', currency: 'EUR', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'FR', name: 'France', currency: 'EUR', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'IT', name: 'Italy', currency: 'EUR', flag: '🇮🇹', locale: 'it-IT' },
  { code: 'ES', name: 'Spain', currency: 'EUR', flag: '🇪🇸', locale: 'es-ES' },
  { code: 'PT', name: 'Portugal', currency: 'EUR', flag: '🇵🇹', locale: 'pt-PT' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', flag: '🇳🇱', locale: 'nl-NL' },
  { code: 'BE', name: 'Belgium', currency: 'EUR', flag: '🇧🇪', locale: 'nl-BE' },
  { code: 'AT', name: 'Austria', currency: 'EUR', flag: '🇦🇹', locale: 'de-AT' },
  { code: 'CH', name: 'Switzerland', currency: 'CHF', flag: '🇨🇭', locale: 'de-CH' },
  { code: 'SE', name: 'Sweden', currency: 'SEK', flag: '🇸🇪', locale: 'sv-SE' },
  { code: 'NO', name: 'Norway', currency: 'NOK', flag: '🇳🇴', locale: 'nb-NO' },
  { code: 'DK', name: 'Denmark', currency: 'DKK', flag: '🇩🇰', locale: 'da-DK' },
  { code: 'FI', name: 'Finland', currency: 'EUR', flag: '🇫🇮', locale: 'fi-FI' },
  { code: 'IE', name: 'Ireland', currency: 'EUR', flag: '🇮🇪', locale: 'en-IE' },
  { code: 'GR', name: 'Greece', currency: 'EUR', flag: '🇬🇷', locale: 'el-GR' },
  { code: 'PL', name: 'Poland', currency: 'PLN', flag: '🇵🇱', locale: 'pl-PL' },
  { code: 'CZ', name: 'Czech Republic', currency: 'CZK', flag: '🇨🇿', locale: 'cs-CZ' },
  { code: 'HU', name: 'Hungary', currency: 'HUF', flag: '🇭🇺', locale: 'hu-HU' },
  { code: 'RO', name: 'Romania', currency: 'RON', flag: '🇷🇴', locale: 'ro-RO' },
  { code: 'BG', name: 'Bulgaria', currency: 'BGN', flag: '🇧🇬', locale: 'bg-BG' },
  { code: 'HR', name: 'Croatia', currency: 'EUR', flag: '🇭🇷', locale: 'hr-HR' },
  { code: 'SK', name: 'Slovakia', currency: 'EUR', flag: '🇸🇰', locale: 'sk-SK' },
  { code: 'SI', name: 'Slovenia', currency: 'EUR', flag: '🇸🇮', locale: 'sl-SI' },
  { code: 'EE', name: 'Estonia', currency: 'EUR', flag: '🇪🇪', locale: 'et-EE' },
  { code: 'LV', name: 'Latvia', currency: 'EUR', flag: '🇱🇻', locale: 'lv-LV' },
  { code: 'LT', name: 'Lithuania', currency: 'EUR', flag: '🇱🇹', locale: 'lt-LT' },
  { code: 'MT', name: 'Malta', currency: 'EUR', flag: '🇲🇹', locale: 'mt-MT' },
  { code: 'CY', name: 'Cyprus', currency: 'EUR', flag: '🇨🇾', locale: 'el-CY' },
  { code: 'IS', name: 'Iceland', currency: 'ISK', flag: '🇮🇸', locale: 'is-IS' },
  { code: 'LU', name: 'Luxembourg', currency: 'EUR', flag: '🇱🇺', locale: 'fr-LU' },
  { code: 'MC', name: 'Monaco', currency: 'EUR', flag: '🇲🇨', locale: 'fr-MC' },
  { code: 'AD', name: 'Andorra', currency: 'EUR', flag: '🇦🇩', locale: 'ca-AD' },
  { code: 'SM', name: 'San Marino', currency: 'EUR', flag: '🇸🇲', locale: 'it-SM' },
  { code: 'VA', name: 'Vatican City', currency: 'EUR', flag: '🇻🇦', locale: 'it-VA' },
  { code: 'LI', name: 'Liechtenstein', currency: 'CHF', flag: '🇱🇮', locale: 'de-LI' },
  { code: 'GI', name: 'Gibraltar', currency: 'GIP', flag: '🇬🇮', locale: 'en-GI' },
  { code: 'IM', name: 'Isle of Man', currency: 'GBP', flag: '🇮🇲', locale: 'en-IM' },
  { code: 'JE', name: 'Jersey', currency: 'GBP', flag: '🇯🇪', locale: 'en-JE' },
  { code: 'GG', name: 'Guernsey', currency: 'GBP', flag: '🇬🇬', locale: 'en-GG' },

  // Asia
  { code: 'JP', name: 'Japan', currency: 'JPY', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'CN', name: 'China', currency: 'CNY', flag: '🇨🇳', locale: 'zh-CN' },
  { code: 'KR', name: 'South Korea', currency: 'KRW', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'IN', name: 'India', currency: 'INR', flag: '🇮🇳', locale: 'en-IN' },
  { code: 'TH', name: 'Thailand', currency: 'THB', flag: '🇹🇭', locale: 'th-TH' },
  { code: 'VN', name: 'Vietnam', currency: 'VND', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'ID', name: 'Indonesia', currency: 'IDR', flag: '🇮🇩', locale: 'id-ID' },
  { code: 'MY', name: 'Malaysia', currency: 'MYR', flag: '🇲🇾', locale: 'ms-MY' },
  { code: 'PH', name: 'Philippines', currency: 'PHP', flag: '🇵🇭', locale: 'en-PH' },
  { code: 'SG', name: 'Singapore', currency: 'SGD', flag: '🇸🇬', locale: 'en-SG' },
  { code: 'PK', name: 'Pakistan', currency: 'PKR', flag: '🇵🇰', locale: 'en-PK' },
  { code: 'BD', name: 'Bangladesh', currency: 'BDT', flag: '🇧🇩', locale: 'bn-BD' },
  { code: 'LK', name: 'Sri Lanka', currency: 'LKR', flag: '🇱🇰', locale: 'si-LK' },
  { code: 'NP', name: 'Nepal', currency: 'NPR', flag: '🇳🇵', locale: 'ne-NP' },
  { code: 'BT', name: 'Bhutan', currency: 'BTN', flag: '🇧🇹', locale: 'dz-BT' },
  { code: 'MV', name: 'Maldives', currency: 'MVR', flag: '🇲🇻', locale: 'dv-MV' },
  { code: 'AF', name: 'Afghanistan', currency: 'AFN', flag: '🇦🇫', locale: 'fa-AF' },
  { code: 'TJ', name: 'Tajikistan', currency: 'TJS', flag: '🇹🇯', locale: 'tg-TJ' },
  { code: 'TM', name: 'Turkmenistan', currency: 'TMT', flag: '🇹🇲', locale: 'tk-TM' },
  { code: 'UZ', name: 'Uzbekistan', currency: 'UZS', flag: '🇺🇿', locale: 'uz-UZ' },
  { code: 'KZ', name: 'Kazakhstan', currency: 'KZT', flag: '🇰🇿', locale: 'kk-KZ' },
  { code: 'KG', name: 'Kyrgyzstan', currency: 'KGS', flag: '🇰🇬', locale: 'ky-KG' },
  { code: 'MN', name: 'Mongolia', currency: 'MNT', flag: '🇲🇳', locale: 'mn-MN' },
  { code: 'KP', name: 'North Korea', currency: 'KPW', flag: '🇰🇵', locale: 'ko-KP' },
  { code: 'TW', name: 'Taiwan', currency: 'TWD', flag: '🇹🇼', locale: 'zh-TW' },
  { code: 'HK', name: 'Hong Kong', currency: 'HKD', flag: '🇭🇰', locale: 'zh-HK' },
  { code: 'MO', name: 'Macau', currency: 'MOP', flag: '🇲🇴', locale: 'zh-MO' },
  { code: 'MM', name: 'Myanmar', currency: 'MMK', flag: '🇲🇲', locale: 'my-MM' },
  { code: 'LA', name: 'Laos', currency: 'LAK', flag: '🇱🇦', locale: 'lo-LA' },
  { code: 'KH', name: 'Cambodia', currency: 'KHR', flag: '🇰🇭', locale: 'km-KH' },
  { code: 'BN', name: 'Brunei', currency: 'BND', flag: '🇧🇳', locale: 'ms-BN' },
  { code: 'TL', name: 'Timor-Leste', currency: 'USD', flag: '🇹🇱', locale: 'pt-TL' },

  // Middle East
  { code: 'SA', name: 'Saudi Arabia', currency: 'SAR', flag: '🇸🇦', locale: 'ar-SA' },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', flag: '🇦🇪', locale: 'ar-AE' },
  { code: 'IL', name: 'Israel', currency: 'ILS', flag: '🇮🇱', locale: 'he-IL' },
  { code: 'TR', name: 'Turkey', currency: 'TRY', flag: '🇹🇷', locale: 'tr-TR' },
  { code: 'EG', name: 'Egypt', currency: 'EGP', flag: '🇪🇬', locale: 'ar-EG' },
  { code: 'QA', name: 'Qatar', currency: 'QAR', flag: '🇶🇦', locale: 'ar-QA' },
  { code: 'KW', name: 'Kuwait', currency: 'KWD', flag: '🇰🇼', locale: 'ar-KW' },
  { code: 'BH', name: 'Bahrain', currency: 'BHD', flag: '🇧🇭', locale: 'ar-BH' },
  { code: 'OM', name: 'Oman', currency: 'OMR', flag: '🇴🇲', locale: 'ar-OM' },
  { code: 'JO', name: 'Jordan', currency: 'JOD', flag: '🇯🇴', locale: 'ar-JO' },
  { code: 'LB', name: 'Lebanon', currency: 'LBP', flag: '🇱🇧', locale: 'ar-LB' },
  { code: 'SY', name: 'Syria', currency: 'SYP', flag: '🇸🇾', locale: 'ar-SY' },
  { code: 'IQ', name: 'Iraq', currency: 'IQD', flag: '🇮🇶', locale: 'ar-IQ' },
  { code: 'IR', name: 'Iran', currency: 'IRR', flag: '🇮🇷', locale: 'fa-IR' },
  { code: 'YE', name: 'Yemen', currency: 'YER', flag: '🇾🇪', locale: 'ar-YE' },
  { code: 'PS', name: 'Palestine', currency: 'ILS', flag: '🇵🇸', locale: 'ar-PS' },

  // Africa
  { code: 'ZA', name: 'South Africa', currency: 'ZAR', flag: '🇿🇦', locale: 'en-ZA' },
  { code: 'NG', name: 'Nigeria', currency: 'NGN', flag: '🇳🇬', locale: 'en-NG' },
  { code: 'KE', name: 'Kenya', currency: 'KES', flag: '🇰🇪', locale: 'en-KE' },
  { code: 'GH', name: 'Ghana', currency: 'GHS', flag: '🇬🇭', locale: 'en-GH' },
  { code: 'TZ', name: 'Tanzania', currency: 'TZS', flag: '🇹🇿', locale: 'sw-TZ' },
  { code: 'UG', name: 'Uganda', currency: 'UGX', flag: '🇺🇬', locale: 'en-UG' },
  { code: 'ET', name: 'Ethiopia', currency: 'ETB', flag: '🇪🇹', locale: 'am-ET' },
  { code: 'MA', name: 'Morocco', currency: 'MAD', flag: '🇲🇦', locale: 'ar-MA' },
  { code: 'DZ', name: 'Algeria', currency: 'DZD', flag: '🇩🇿', locale: 'ar-DZ' },
  { code: 'TN', name: 'Tunisia', currency: 'TND', flag: '🇹🇳', locale: 'ar-TN' },
  { code: 'LY', name: 'Libya', currency: 'LYD', flag: '🇱🇾', locale: 'ar-LY' },
  { code: 'SD', name: 'Sudan', currency: 'SDG', flag: '🇸🇩', locale: 'ar-SD' },
  { code: 'AO', name: 'Angola', currency: 'AOA', flag: '🇦🇴', locale: 'pt-AO' },
  { code: 'MZ', name: 'Mozambique', currency: 'MZN', flag: '🇲🇿', locale: 'pt-MZ' },
  { code: 'ZM', name: 'Zambia', currency: 'ZMW', flag: '🇿🇲', locale: 'en-ZM' },
  { code: 'ZW', name: 'Zimbabwe', currency: 'ZWL', flag: '🇿🇼', locale: 'en-ZW' },
  { code: 'BW', name: 'Botswana', currency: 'BWP', flag: '🇧🇼', locale: 'en-BW' },
  { code: 'NA', name: 'Namibia', currency: 'NAD', flag: '🇳🇦', locale: 'en-NA' },
  { code: 'SZ', name: 'Eswatini', currency: 'SZL', flag: '🇸🇿', locale: 'en-SZ' },
  { code: 'LS', name: 'Lesotho', currency: 'LSL', flag: '🇱🇸', locale: 'en-LS' },
  { code: 'MW', name: 'Malawi', currency: 'MWK', flag: '🇲🇼', locale: 'en-MW' },
  { code: 'MU', name: 'Mauritius', currency: 'MUR', flag: '🇲🇺', locale: 'en-MU' },
  { code: 'SC', name: 'Seychelles', currency: 'SCR', flag: '🇸🇨', locale: 'en-SC' },
  { code: 'MR', name: 'Mauritania', currency: 'MRU', flag: '🇲🇷', locale: 'ar-MR' },
  { code: 'ML', name: 'Mali', currency: 'XOF', flag: '🇲🇱', locale: 'fr-ML' },
  { code: 'NE', name: 'Niger', currency: 'XOF', flag: '🇳🇪', locale: 'fr-NE' },
  { code: 'BF', name: 'Burkina Faso', currency: 'XOF', flag: '🇧🇫', locale: 'fr-BF' },
  { code: 'TD', name: 'Chad', currency: 'XAF', flag: '🇹🇩', locale: 'fr-TD' },
  { code: 'CF', name: 'Central African Republic', currency: 'XAF', flag: '🇨🇫', locale: 'fr-CF' },
  { code: 'CM', name: 'Cameroon', currency: 'XAF', flag: '🇨🇲', locale: 'fr-CM' },
  { code: 'SN', name: 'Senegal', currency: 'XOF', flag: '🇸🇳', locale: 'fr-SN' },
  { code: 'CI', name: 'Ivory Coast', currency: 'XOF', flag: '🇨🇮', locale: 'fr-CI' },
  { code: 'BJ', name: 'Benin', currency: 'XOF', flag: '🇧🇯', locale: 'fr-BJ' },
  { code: 'TG', name: 'Togo', currency: 'XOF', flag: '🇹🇬', locale: 'fr-TG' },
  { code: 'SL', name: 'Sierra Leone', currency: 'SLL', flag: '🇸🇱', locale: 'en-SL' },
  { code: 'LR', name: 'Liberia', currency: 'LRD', flag: '🇱🇷', locale: 'en-LR' },
  { code: 'GM', name: 'Gambia', currency: 'GMD', flag: '🇬🇲', locale: 'en-GM' },
  { code: 'GN', name: 'Guinea', currency: 'GNF', flag: '🇬🇳', locale: 'fr-GN' },
  { code: 'GW', name: 'Guinea-Bissau', currency: 'XOF', flag: '🇬🇼', locale: 'pt-GW' },
  { code: 'CV', name: 'Cape Verde', currency: 'CVE', flag: '🇨🇻', locale: 'pt-CV' },
  { code: 'SO', name: 'Somalia', currency: 'SOS', flag: '🇸🇴', locale: 'so-SO' },
  { code: 'DJ', name: 'Djibouti', currency: 'DJF', flag: '🇩🇯', locale: 'fr-DJ' },
  { code: 'ER', name: 'Eritrea', currency: 'ERN', flag: '🇪🇷', locale: 'ti-ER' },
  { code: 'SS', name: 'South Sudan', currency: 'SSP', flag: '🇸🇸', locale: 'en-SS' },
  { code: 'RW', name: 'Rwanda', currency: 'RWF', flag: '🇷🇼', locale: 'rw-RW' },
  { code: 'BI', name: 'Burundi', currency: 'BIF', flag: '🇧🇮', locale: 'fr-BI' },
  { code: 'CD', name: 'DR Congo', currency: 'CDF', flag: '🇨🇩', locale: 'fr-CD' },
  { code: 'CG', name: 'Republic of the Congo', currency: 'XAF', flag: '🇨🇬', locale: 'fr-CG' },
  { code: 'GA', name: 'Gabon', currency: 'XAF', flag: '🇬🇦', locale: 'fr-GA' },
  { code: 'GQ', name: 'Equatorial Guinea', currency: 'XAF', flag: '🇬🇶', locale: 'es-GQ' },
  { code: 'MG', name: 'Madagascar', currency: 'MGA', flag: '🇲🇬', locale: 'mg-MG' },
  { code: 'RE', name: 'Réunion', currency: 'EUR', flag: '🇷🇪', locale: 'fr-RE' },
  { code: 'YT', name: 'Mayotte', currency: 'EUR', flag: '🇾🇹', locale: 'fr-YT' },
  { code: 'MQ', name: 'Martinique', currency: 'EUR', flag: '🇲🇶', locale: 'fr-MQ' },
  { code: 'GP', name: 'Guadeloupe', currency: 'EUR', flag: '🇬🇵', locale: 'fr-GP' },
  { code: 'KM', name: 'Comoros', currency: 'KMF', flag: '🇰🇲', locale: 'ar-KM' },

  // Oceania
  { code: 'AU', name: 'Australia', currency: 'AUD', flag: '🇦🇺', locale: 'en-AU' },
  { code: 'NZ', name: 'New Zealand', currency: 'NZD', flag: '🇳🇿', locale: 'en-NZ' },
  { code: 'FJ', name: 'Fiji', currency: 'FJD', flag: '🇫🇯', locale: 'en-FJ' },
  { code: 'PG', name: 'Papua New Guinea', currency: 'PGK', flag: '🇵🇬', locale: 'en-PG' },
  { code: 'SB', name: 'Solomon Islands', currency: 'SBD', flag: '🇸🇧', locale: 'en-SB' },
  { code: 'VU', name: 'Vanuatu', currency: 'VUV', flag: '🇻🇺', locale: 'en-VU' },
  { code: 'WS', name: 'Samoa', currency: 'WST', flag: '🇼🇸', locale: 'en-WS' },
  { code: 'TO', name: 'Tonga', currency: 'TOP', flag: '🇹🇴', locale: 'en-TO' },
  { code: 'PW', name: 'Palau', currency: 'USD', flag: '🇵🇼', locale: 'en-PW' },
  { code: 'FM', name: 'Micronesia', currency: 'USD', flag: '🇫🇲', locale: 'en-FM' },
  { code: 'KI', name: 'Kiribati', currency: 'AUD', flag: '🇰🇮', locale: 'en-KI' },
  { code: 'NR', name: 'Nauru', currency: 'AUD', flag: '🇳🇷', locale: 'en-NR' },
  { code: 'TV', name: 'Tuvalu', currency: 'AUD', flag: '🇹🇻', locale: 'en-TV' },
  { code: 'MH', name: 'Marshall Islands', currency: 'USD', flag: '🇲🇭', locale: 'en-MH' },
  { code: 'NC', name: 'New Caledonia', currency: 'XPF', flag: '🇳🇨', locale: 'fr-NC' },
  { code: 'PF', name: 'French Polynesia', currency: 'XPF', flag: '🇵🇫', locale: 'fr-PF' },
  { code: 'WF', name: 'Wallis and Futuna', currency: 'XPF', flag: '🇼🇫', locale: 'fr-WF' },
  { code: 'AS', name: 'American Samoa', currency: 'USD', flag: '🇦🇸', locale: 'en-AS' },
  { code: 'GU', name: 'Guam', currency: 'USD', flag: '🇬🇺', locale: 'en-GU' },
  { code: 'VI', name: 'U.S. Virgin Islands', currency: 'USD', flag: '🇻🇮', locale: 'en-VI' },
  { code: 'CK', name: 'Cook Islands', currency: 'NZD', flag: '🇨🇰', locale: 'en-CK' },
  { code: 'NU', name: 'Niue', currency: 'NZD', flag: '🇳🇺', locale: 'en-NU' },
  { code: 'TK', name: 'Tokelau', currency: 'NZD', flag: '🇹🇰', locale: 'en-TK' },
];

// Map of locale patterns to currency codes
const LOCALE_CURRENCY_MAP: Record<string, string> = {};
ALL_COUNTRIES.forEach(country => {
  LOCALE_CURRENCY_MAP[country.locale] = country.currency;
});

// Fallback language to currency mapping
const LANGUAGE_CURRENCY_MAP: Record<string, string> = {
  'en': 'USD', 'es': 'USD', 'fr': 'EUR', 'de': 'EUR', 'it': 'EUR',
  'pt': 'EUR', 'ja': 'JPY', 'zh': 'CNY', 'ko': 'KRW', 'ru': 'RUB',
  'ar': 'SAR', 'hi': 'INR', 'nl': 'EUR', 'sv': 'SEK', 'no': 'NOK',
  'da': 'DKK', 'pl': 'PLN', 'cs': 'CZK', 'hu': 'HUF', 'tr': 'TRY',
  'th': 'THB', 'vi': 'VND', 'id': 'IDR', 'ms': 'MYR', 'he': 'ILS',
  'uk': 'UAH', 'ro': 'RON', 'bg': 'BGN', 'hr': 'EUR', 'sk': 'EUR',
  'fi': 'EUR', 'el': 'EUR', 'is': 'ISK', 'fa': 'IRR', 'ur': 'PKR',
  'bn': 'BDT', 'si': 'LKR', 'ne': 'NPR', 'my': 'MMK', 'lo': 'LAK',
  'km': 'KHR', 'sw': 'TZS', 'am': 'ETB', 'rw': 'RWF', 'mg': 'MGA',
  'ti': 'ERN', 'so': 'SOS', 'dv': 'MVR', 'tg': 'TJS', 'tk': 'TMT',
  'uz': 'UZS', 'kk': 'KZT', 'ky': 'KGS', 'mn': 'MNT', 'dz': 'BTN',
  'ca': 'EUR', 'lb': 'LBP', 'ps': 'ILS',
};

// Currency symbols
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'C$', AUD: 'A$',
  CHF: 'Fr', CNY: '¥', INR: '₹', MXN: '$', BRL: 'R$', KRW: '₩',
  SGD: 'S$', HKD: 'HK$', SEK: 'kr', NOK: 'kr', DKK: 'kr', PLN: 'zł',
  THB: '฿', ZAR: 'R', AED: 'د.إ', SAR: '﷼', TRY: '₺', NZD: 'NZ$',
  PHP: '₱', MYR: 'RM', IDR: 'Rp', ILS: '₪', CLP: '$', COP: '$',
  ARS: '$', PEN: 'S/', EGP: '£', NGN: '₦', KES: 'KSh', TWD: 'NT$',
  VND: '₫', PKR: '₨', BDT: '৳', CZK: 'Kč', HUF: 'Ft', RON: 'lei',
  ISK: 'kr', UAH: '₴', QAR: 'ر.ق', KWD: 'د.ك', BHD: '.د.ب', OMR: 'ر.ع.',
  BGN: 'лв', HRK: 'kn', RUB: '₽', MAD: 'د.م.', TND: 'د.ت', DZD: 'د.ج',
  LBP: 'ل.ل', SYP: '£S', IQD: 'ع.د', IRR: '﷼', YER: '﷼', JOD: 'د.ا',
  LYD: 'ل.د', SDG: 'ج.س.', AOA: 'Kz', MZN: 'MT', ZMW: 'ZK', ZWL: 'Z$',
  BWP: 'P', NAD: 'N$', SZL: 'L', LSL: 'L', MWK: 'MK',
  SCR: '₨', MRU: 'UM', XOF: 'CFA', XAF: 'FCFA', SLL: 'Le', LRD: 'L$',
  GMD: 'D', GNF: 'FG', CVE: '$', SOS: 'Sh', DJF: 'Fdj', ERN: 'Nfk',
  SSP: '£', RWF: 'RWF', BIF: 'FBu', CDF: 'FC', PGK: 'K',
  SBD: 'SI$', VUV: 'VT', WST: 'T', TOP: 'T$', FJD: 'FJ$', MGA: 'Ar',
  KMF: 'CF', SRD: '$', GYD: '$', BSD: 'B$', BZD: 'BZ$',
  HTG: 'G', JMD: 'J$', TTD: 'TT$', XCD: 'EC$', DOP: 'RD$', CUP: '₱',
  GTQ: 'Q', HNL: 'L', NIO: 'C$', CRC: '₡', PAB: 'B/.', BMD: '$',
  KYD: 'CI$', ANG: 'ƒ', AWG: 'ƒ', XPF: '₣', MUR: '₨',
};

// Detect device locale
export function detectDeviceLocale(): string {
  if (typeof navigator !== 'undefined') {
    return navigator.language || (navigator.languages && navigator.languages[0]) || 'en-US';
  }
  return 'en-US';
}

// Detect user's country from timezone
export function detectCountryFromTimezone(): string | null {
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const tzToCountry: Record<string, string> = {
      'America/New_York': 'US', 'America/Los_Angeles': 'US', 'America/Chicago': 'US',
      'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Mexico_City': 'MX',
      'Europe/London': 'GB', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE',
      'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'Europe/Portugal': 'PT',
      'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Vienna': 'AT',
      'Europe/Zurich': 'CH', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO',
      'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL',
      'Europe/Prague': 'CZ', 'Europe/Budapest': 'HU', 'Europe/Bucharest': 'RO',
      'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK',
      'Asia/Taipei': 'TW', 'Asia/Seoul': 'KR', 'Asia/Kolkata': 'IN',
      'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Jakarta': 'ID',
      'Asia/Singapore': 'SG', 'Asia/Manila': 'PH', 'Asia/Kuala_Lumpur': 'MY',
      'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Jerusalem': 'IL',
      'Asia/Istanbul': 'TR', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU',
      'Pacific/Auckland': 'NZ', 'Africa/Johannesburg': 'ZA', 'Africa/Lagos': 'NG',
      'Africa/Nairobi': 'KE',
    };
    return tzToCountry[timezone] || null;
  } catch {
    return null;
  }
}

// Comprehensive currency detection
export function detectDeviceCurrency(): string {
  const locale = detectDeviceLocale();
  
  // Try exact locale match
  if (LOCALE_CURRENCY_MAP[locale]) {
    return LOCALE_CURRENCY_MAP[locale];
  }
  
  // Try language prefix match
  const lang = locale.split('-')[0];
  if (LANGUAGE_CURRENCY_MAP[lang]) {
    return LANGUAGE_CURRENCY_MAP[lang];
  }
  
  // Try timezone-based country detection
  const countryFromTz = detectCountryFromTimezone();
  if (countryFromTz) {
    const country = ALL_COUNTRIES.find(c => c.code === countryFromTz);
    if (country) return country.currency;
  }
  
  return 'USD';
}

// Get country info by code
export function getCountryInfo(countryCode: string): CountryInfo | undefined {
  return ALL_COUNTRIES.find(c => c.code === countryCode);
}

// Get currency symbol
export function getCurrencySymbol(currencyCode: string): string {
  return CURRENCY_SYMBOLS[currencyCode] || currencyCode;
}

// Get full currency info
export function getCurrencyInfo(currencyCode: string): CurrencyInfo {
  const locale = detectDeviceLocale();
  return {
    code: currencyCode,
    symbol: getCurrencySymbol(currencyCode),
    locale,
    name: getCurrencyName(currencyCode),
    flag: ALL_COUNTRIES.find(c => c.currency === currencyCode)?.flag,
  };
}

// Get currency name
export function getCurrencyName(currencyCode: string, locale?: string): string {
  try {
    return new Intl.DisplayNames([locale || getDisplayLocale()], { type: 'currency' }).of(currencyCode) || currencyCode;
  } catch {
    return currencyCode;
  }
}

// The locale the user picked for numbers (from their country), or null to
// follow the device. App.tsx sets it from the saved preferences, so every
// amount in the app formats the same way.
let preferredLocale: string | null = null;

export function setPreferredLocale(locale: string | null) {
  preferredLocale = locale && isSupportedLocale(locale) ? locale : null;
}

export function getDisplayLocale(): string {
  return preferredLocale || detectDeviceLocale();
}

export function isSupportedLocale(locale: string): boolean {
  try {
    return Intl.NumberFormat.supportedLocalesOf([locale]).length > 0;
  } catch {
    return false;
  }
}

// Format currency value
export function formatCurrencyValue(amount: number | string, currencyCode: string, locale?: string): string {
  const num = typeof amount === 'number' ? amount : (parseFloat(amount) || 0);
  const resolvedLocale = locale || getDisplayLocale();
  
  try {
    return new Intl.NumberFormat(resolvedLocale, {
      style: 'currency',
      currency: currencyCode,
    }).format(num);
  } catch {
    return `${getCurrencySymbol(currencyCode)} ${num.toFixed(2)}`;
  }
}

// Get all currencies grouped by region
export function getCurrenciesByRegion() {
  const regions: Record<string, CountryInfo[]> = {
    'Americas': ALL_COUNTRIES.filter(c => ['US', 'CA', 'MX'].includes(c.code)),
    'South America': ALL_COUNTRIES.filter(c => ['BR', 'AR', 'CO', 'PE', 'VE', 'CL', 'EC', 'BO', 'PY', 'UY', 'GY', 'SR'].includes(c.code)),
    'Caribbean': ALL_COUNTRIES.filter(c => ['CU', 'JM', 'HT', 'DO', 'PR', 'TT', 'BB', 'BS', 'LC', 'GD', 'VC', 'AG', 'KN', 'DM', 'AI', 'BM', 'VG', 'KY', 'TC', 'MS'].includes(c.code)),
    'Europe': ALL_COUNTRIES.filter(c => ['GB', 'DE', 'FR', 'IT', 'ES', 'PT', 'NL', 'BE', 'AT', 'CH', 'SE', 'NO', 'DK', 'FI', 'IE', 'GR', 'PL', 'CZ', 'HU', 'RO', 'BG', 'HR', 'SK', 'SI', 'EE', 'LV', 'LT', 'MT', 'CY', 'IS', 'LU', 'MC', 'AD', 'SM', 'VA', 'LI', 'GI', 'IM', 'JE', 'GG'].includes(c.code)),
    'Asia': ALL_COUNTRIES.filter(c => ['JP', 'CN', 'KR', 'IN', 'TH', 'VN', 'ID', 'MY', 'PH', 'SG', 'PK', 'BD', 'LK', 'NP', 'BT', 'MV', 'AF', 'TJ', 'TM', 'UZ', 'KZ', 'KG', 'MN', 'KP', 'TW', 'HK', 'MO', 'MM', 'LA', 'KH', 'BN', 'TL'].includes(c.code)),
    'Middle East': ALL_COUNTRIES.filter(c => ['SA', 'AE', 'IL', 'TR', 'EG', 'QA', 'KW', 'BH', 'OM', 'JO', 'LB', 'SY', 'IQ', 'IR', 'YE', 'PS'].includes(c.code)),
    'Africa': ALL_COUNTRIES.filter(c => ['ZA', 'NG', 'KE', 'GH', 'TZ', 'UG', 'ET', 'MA', 'DZ', 'TN', 'LY', 'SD', 'AO', 'MZ', 'ZM', 'ZW', 'BW', 'NA', 'SZ', 'LS', 'MW', 'MU', 'SC', 'MR', 'ML', 'NE', 'BF', 'TD', 'CF', 'CM', 'SN', 'CI', 'BJ', 'TG', 'SL', 'LR', 'GM', 'GN', 'GW', 'CV', 'SO', 'DJ', 'ER', 'SS', 'RW', 'BI', 'CD', 'CG', 'GA', 'GQ', 'MG', 'RE', 'YT', 'MQ', 'GP', 'KM'].includes(c.code)),
    'Oceania': ALL_COUNTRIES.filter(c => ['AU', 'NZ', 'FJ', 'PG', 'SB', 'VU', 'WS', 'TO', 'PW', 'FM', 'KI', 'NR', 'TV', 'MH', 'NC', 'PF', 'WF', 'AS', 'GU', 'VI', 'CK', 'NU', 'TK'].includes(c.code)),
  };
  return regions;
}

// Popular currencies for quick selection
export const POPULAR_CURRENCIES = [
  { code: 'USD', name: 'US Dollar', flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', name: 'British Pound', flag: '🇬🇧' },
  { code: 'JPY', name: 'Japanese Yen', flag: '🇯🇵' },
  { code: 'CAD', name: 'Canadian Dollar', flag: '🇨🇦' },
  { code: 'AUD', name: 'Australian Dollar', flag: '🇦🇺' },
  { code: 'CHF', name: 'Swiss Franc', flag: '🇨🇭' },
  { code: 'CNY', name: 'Chinese Yuan', flag: '🇨🇳' },
  { code: 'INR', name: 'Indian Rupee', flag: '🇮🇳' },
  { code: 'MXN', name: 'Mexican Peso', flag: '🇲🇽' },
  { code: 'BRL', name: 'Brazilian Real', flag: '🇧🇷' },
  { code: 'KRW', name: 'South Korean Won', flag: '🇰🇷' },
  { code: 'SGD', name: 'Singapore Dollar', flag: '🇸🇬' },
  { code: 'HKD', name: 'Hong Kong Dollar', flag: '🇭🇰' },
  { code: 'SEK', name: 'Swedish Krona', flag: '🇸🇪' },
  { code: 'NOK', name: 'Norwegian Krone', flag: '🇳🇴' },
  { code: 'DKK', name: 'Danish Krone', flag: '🇩🇰' },
  { code: 'PLN', name: 'Polish Zloty', flag: '🇵🇱' },
  { code: 'THB', name: 'Thai Baht', flag: '🇹🇭' },
  { code: 'ZAR', name: 'South African Rand', flag: '🇿🇦' },
  { code: 'AED', name: 'UAE Dirham', flag: '🇦🇪' },
  { code: 'SAR', name: 'Saudi Riyal', flag: '🇸🇦' },
  { code: 'TRY', name: 'Turkish Lira', flag: '🇹🇷' },
  { code: 'NZD', name: 'New Zealand Dollar', flag: '🇳🇿' },
  { code: 'PHP', name: 'Philippine Peso', flag: '🇵🇭' },
  { code: 'MYR', name: 'Malaysian Ringgit', flag: '🇲🇾' },
  { code: 'IDR', name: 'Indonesian Rupiah', flag: '🇮🇩' },
  { code: 'ILS', name: 'Israeli Shekel', flag: '🇮🇱' },
  { code: 'CLP', name: 'Chilean Peso', flag: '🇨🇱' },
  { code: 'COP', name: 'Colombian Peso', flag: '🇨🇴' },
  { code: 'ARS', name: 'Argentine Peso', flag: '🇦🇷' },
  { code: 'PEN', name: 'Peruvian Sol', flag: '🇵🇪' },
  { code: 'EGP', name: 'Egyptian Pound', flag: '🇪🇬' },
  { code: 'NGN', name: 'Nigerian Naira', flag: '🇳🇬' },
  { code: 'KES', name: 'Kenyan Shilling', flag: '🇰🇪' },
  { code: 'TWD', name: 'Taiwan Dollar', flag: '🇹🇼' },
  { code: 'VND', name: 'Vietnamese Dong', flag: '🇻🇳' },
  { code: 'PKR', name: 'Pakistani Rupee', flag: '🇵🇰' },
  { code: 'BDT', name: 'Bangladeshi Taka', flag: '🇧🇩' },
  { code: 'CZK', name: 'Czech Koruna', flag: '🇨🇿' },
  { code: 'HUF', name: 'Hungarian Forint', flag: '🇭🇺' },
  { code: 'RON', name: 'Romanian Leu', flag: '🇷🇴' },
  { code: 'ISK', name: 'Icelandic Krona', flag: '🇮🇸' },
  { code: 'UAH', name: 'Ukrainian Hryvnia', flag: '🇺🇦' },
  { code: 'QAR', name: 'Qatari Riyal', flag: '🇶🇦' },
  { code: 'KWD', name: 'Kuwaiti Dinar', flag: '🇰🇼' },
  { code: 'BHD', name: 'Bahraini Dinar', flag: '🇧🇭' },
  { code: 'OMR', name: 'Omani Rial', flag: '🇴🇲' },
  { code: 'JOD', name: 'Jordanian Dinar', flag: '🇯🇴' },
  { code: 'LBP', name: 'Lebanese Pound', flag: '🇱🇧' },
  { code: 'MAD', name: 'Moroccan Dirham', flag: '🇲🇦' },
];

// The ten most traded currencies in the world (BIS triennial survey),
// plus the Dominican peso, shown first in the currency picker.
export const TOP_CURRENCIES = ['USD', 'EUR', 'JPY', 'GBP', 'CNY', 'AUD', 'CAD', 'CHF', 'HKD', 'SGD', 'DOP'];

// Flag shown beside each top currency.
export const TOP_CURRENCY_FLAGS: Record<string, string> = {
  USD: '🇺🇸', EUR: '🇪🇺', JPY: '🇯🇵', GBP: '🇬🇧', CNY: '🇨🇳', AUD: '🇦🇺',
  CAD: '🇨🇦', CHF: '🇨🇭', HKD: '🇭🇰', SGD: '🇸🇬', DOP: '🇩🇴',
};

// Every currency used by a country in the list, A to Z, for "More currencies".
export const ALL_CURRENCY_CODES: string[] = Array.from(
  new Set(ALL_COUNTRIES.map(c => c.currency))
).sort();

// The country this device seems to be in, for a first guess.
export function detectDeviceCountry(): string {
  const locale = detectDeviceLocale();
  const region = locale.split('-')[1]?.toUpperCase();
  if (region && ALL_COUNTRIES.some(c => c.code === region)) return region;
  return detectCountryFromTimezone() || 'US';
}
