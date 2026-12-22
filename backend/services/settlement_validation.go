package services

import (
	"errors"
	"regexp"
	"strings"
)

var tanzaniaSettlementPhone = regexp.MustCompile(`^(?:\+?255|0)[67][0-9]{8}$`)

func validateSettlement(method *string, bank, account, provider, phone **string) error {
	clean := func(value **string) {
		if *value == nil {
			return
		}
		trimmed := strings.TrimSpace(**value)
		if trimmed == "" {
			*value = nil
		} else {
			*value = &trimmed
		}
	}

	clean(bank)
	clean(account)
	clean(provider)
	clean(phone)

	if method == nil {
		return errors.New("settlement method is required")
	}

	selected := strings.ToLower(strings.TrimSpace(*method))
	switch selected {
	case "bank":
		if *bank == nil || *account == nil {
			return errors.New("bank name and account number are required")
		}
		*provider = nil
		*phone = nil

	case "mobile_money":
		if *provider == nil || *phone == nil {
			return errors.New("mobile money provider and phone number are required")
		}

		providerKey := strings.ToLower(strings.TrimSpace(**provider))
		providerKey = strings.NewReplacer(" ", "_", "-", "_").Replace(providerKey)

		providers := map[string]string{
			"mpesa":        "mpesa",
			"m_pesa":       "mpesa",
			"mixx_by_yas":  "mixx_by_yas",
			"tigo_pesa":    "mixx_by_yas",
			"airtel_money": "airtel_money",
			"halopesa":     "halopesa",
			"halo_pesa":    "halopesa",
			"azampesa":     "azampesa",
			"azam_pesa":    "azampesa",
		}

		canonical, ok := providers[providerKey]
		if !ok {
			return errors.New("unsupported mobile money provider")
		}
		*provider = &canonical

		if !tanzaniaSettlementPhone.MatchString(**phone) {
			return errors.New("enter a valid Tanzania mobile number, for example 07XXXXXXXX or +2557XXXXXXXX")
		}

		*bank = nil
		*account = nil

	default:
		return errors.New("settlement method must be bank or mobile_money")
	}

	*method = selected
	return nil
}
