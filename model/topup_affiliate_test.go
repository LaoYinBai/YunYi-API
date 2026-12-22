package model

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// setupAffiliateRebateTest resets the tables and the globals this feature
// reads (global ratio, payment compliance) and restores them afterwards.
func setupAffiliateRebateTest(t *testing.T, ratio float64, compliance bool) {
	t.Helper()
	DB.Exec("DELETE FROM users")
	DB.Exec("DELETE FROM top_ups")
	DB.Exec("DELETE FROM logs")
	t.Cleanup(func() {
		DB.Exec("DELETE FROM users")
		DB.Exec("DELETE FROM top_ups")
		DB.Exec("DELETE FROM logs")
	})

	prevRatio := common.AffiliateTopUpRatio
	common.AffiliateTopUpRatio = ratio
	t.Cleanup(func() { common.AffiliateTopUpRatio = prevRatio })

	setting := operation_setting.GetPaymentSetting()
	prevConfirmed := setting.ComplianceConfirmed
	prevVersion := setting.ComplianceTermsVersion
	setting.ComplianceConfirmed = compliance
	setting.ComplianceTermsVersion = operation_setting.CurrentComplianceTermsVersion
	t.Cleanup(func() {
		setting.ComplianceConfirmed = prevConfirmed
		setting.ComplianceTermsVersion = prevVersion
	})
}

func createAffiliateUser(t *testing.T, username, affCode string, inviterId int, affRatio float64) *User {
	t.Helper()
	user := &User{
		Username:  username,
		AffCode:   affCode,
		InviterId: inviterId,
		AffRatio:  affRatio,
		Role:      1,
		Status:    1,
	}
	require.NoError(t, DB.Create(user).Error)
	return user
}

func createPendingEpayTopUp(t *testing.T, userId int, tradeNo string, amount int64) {
	t.Helper()
	topUp := &TopUp{
		UserId:          userId,
		Amount:          amount,
		Money:           float64(amount),
		TradeNo:         tradeNo,
		PaymentProvider: PaymentProviderEpay,
		Status:          common.TopUpStatusPending,
		CreateTime:      common.GetTimestamp(),
	}
	require.NoError(t, DB.Create(topUp).Error)
}

func getUserAffQuota(t *testing.T, userId int) (affQuota, affHistory int) {
	t.Helper()
	var user User
	require.NoError(t, DB.First(&user, userId).Error)
	return user.AffQuota, user.AffHistoryQuota
}

func TestTopUpAffiliateRebateEpay(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)
	inviter := createAffiliateUser(t, "rebate-inviter", "RBIV", 0, 0)
	invitee := createAffiliateUser(t, "rebate-invitee", "RBIE", inviter.Id, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-1", 10)

	alreadyDone, err := RechargeEpay("aff-epay-1", "", "127.0.0.1")
	require.NoError(t, err)
	require.False(t, alreadyDone)

	// $10 top-up = 5,000,000 quota; 5% rebate = 250,000.
	affQuota, affHistory := getUserAffQuota(t, inviter.Id)
	assert.Equal(t, 250000, affQuota)
	assert.Equal(t, 250000, affHistory)
	var gotInvitee User
	require.NoError(t, DB.First(&gotInvitee, invitee.Id).Error)
	assert.Equal(t, 5000000, gotInvitee.Quota)
}

func TestTopUpAffiliateRebateNoInviter(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)
	invitee := createAffiliateUser(t, "rebate-solo", "RBSO", 0, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-2", 10)

	alreadyDone, err := RechargeEpay("aff-epay-2", "", "127.0.0.1")
	require.NoError(t, err)
	require.False(t, alreadyDone)

	var count int64
	require.NoError(t, DB.Model(&User{}).Where("aff_quota > 0").Count(&count).Error)
	assert.Zero(t, count)
}

func TestTopUpAffiliateRebatePerUserRatio(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)
	inviter := createAffiliateUser(t, "rebate-inviter-10", "RB10", 0, 0.1)
	invitee := createAffiliateUser(t, "rebate-invitee-10", "RB1X", inviter.Id, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-3", 10)

	_, err := RechargeEpay("aff-epay-3", "", "127.0.0.1")
	require.NoError(t, err)

	// Per-user 10% overrides the global 5%: 500,000, not 250,000.
	affQuota, affHistory := getUserAffQuota(t, inviter.Id)
	assert.Equal(t, 500000, affQuota)
	assert.Equal(t, 500000, affHistory)
}

func TestTopUpAffiliateRebateRatioZero(t *testing.T) {
	setupAffiliateRebateTest(t, 0, true)
	inviter := createAffiliateUser(t, "rebate-inviter-0", "RBZ0", 0, 0)
	invitee := createAffiliateUser(t, "rebate-invitee-0", "RBZX", inviter.Id, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-4", 10)

	_, err := RechargeEpay("aff-epay-4", "", "127.0.0.1")
	require.NoError(t, err)

	affQuota, _ := getUserAffQuota(t, inviter.Id)
	assert.Zero(t, affQuota)
}

func TestTopUpAffiliateRebateComplianceOff(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, false)
	inviter := createAffiliateUser(t, "rebate-inviter-nc", "RBNC", 0, 0)
	invitee := createAffiliateUser(t, "rebate-invitee-nc", "RBNX", inviter.Id, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-5", 10)

	_, err := RechargeEpay("aff-epay-5", "", "127.0.0.1")
	require.NoError(t, err)

	affQuota, _ := getUserAffQuota(t, inviter.Id)
	assert.Zero(t, affQuota)
}

func TestTopUpAffiliateRebateIdempotent(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)
	inviter := createAffiliateUser(t, "rebate-inviter-idem", "RBID", 0, 0)
	invitee := createAffiliateUser(t, "rebate-invitee-idem", "RBIX", inviter.Id, 0)
	createPendingEpayTopUp(t, invitee.Id, "aff-epay-6", 10)

	alreadyDone, err := RechargeEpay("aff-epay-6", "", "127.0.0.1")
	require.NoError(t, err)
	require.False(t, alreadyDone)

	alreadyDone, err = RechargeEpay("aff-epay-6", "", "127.0.0.1")
	require.NoError(t, err)
	require.True(t, alreadyDone, "a duplicate callback must be reported as already done")

	// The rebate is paid exactly once, not twice.
	affQuota, affHistory := getUserAffQuota(t, inviter.Id)
	assert.Equal(t, 250000, affQuota)
	assert.Equal(t, 250000, affHistory)
}

func TestTransferAffQuotaNoMinimum(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)
	user := createAffiliateUser(t, "transfer-small", "TRSM", 0, 0)
	require.NoError(t, DB.Model(&User{}).Where("id = ?", user.Id).Updates(map[string]any{"aff_quota": 50000, "quota": 0}).Error)

	// $0.10 of rebate transfers now that the $1 minimum is gone.
	require.NoError(t, user.TransferAffQuotaToQuota(50000))
	var got User
	require.NoError(t, DB.First(&got, user.Id).Error)
	assert.Equal(t, 0, got.AffQuota)
	assert.Equal(t, 50000, got.Quota)

	// Non-positive amounts are still rejected.
	require.Error(t, user.TransferAffQuotaToQuota(0))
	require.Error(t, user.TransferAffQuotaToQuota(-1))
}

func TestTopUpAffiliateRebateBlocksSameRegisterIPAndSelfReferral(t *testing.T) {
	setupAffiliateRebateTest(t, 0.05, true)

	// 1. Self-referral (inviter_id == user_id) never grants rebate.
	selfUser := createAffiliateUser(t, "self-ref", "SELF", 0, 0)
	require.NoError(t, DB.Model(&User{}).Where("id = ?", selfUser.Id).Update("inviter_id", selfUser.Id).Error)
	createPendingEpayTopUp(t, selfUser.Id, "aff-self-1", 10)
	_, err := RechargeEpay("aff-self-1", "", "203.0.113.10")
	require.NoError(t, err)
	affQuota, affHistory := getUserAffQuota(t, selfUser.Id)
	assert.Zero(t, affQuota)
	assert.Zero(t, affHistory)

	// 2. Same non-empty register_ip blocks automatic rebate while still crediting top-up.
	inviterSame := createAffiliateUser(t, "same-ip-inviter", "SIIN", 0, 0)
	inviteeSame := createAffiliateUser(t, "same-ip-invitee", "SIIE", inviterSame.Id, 0)
	require.NoError(t, DB.Model(&User{}).Where("id IN ?", []int{inviterSame.Id, inviteeSame.Id}).Update("register_ip", "203.0.113.20").Error)
	createPendingEpayTopUp(t, inviteeSame.Id, "aff-same-1", 10)
	_, err = RechargeEpay("aff-same-1", "", "203.0.113.20")
	require.NoError(t, err)
	affQuota, affHistory = getUserAffQuota(t, inviterSame.Id)
	assert.Zero(t, affQuota)
	assert.Zero(t, affHistory)
	var gotInvitee User
	require.NoError(t, DB.First(&gotInvitee, inviteeSame.Id).Error)
	assert.Equal(t, 5000000, gotInvitee.Quota)

	// 3. Different register_ips grant the normal 5% rebate.
	inviterDiff := createAffiliateUser(t, "diff-ip-inviter", "DIIN", 0, 0)
	inviteeDiff := createAffiliateUser(t, "diff-ip-invitee", "DIIE", inviterDiff.Id, 0)
	require.NoError(t, DB.Model(&User{}).Where("id = ?", inviterDiff.Id).Update("register_ip", "203.0.113.30").Error)
	require.NoError(t, DB.Model(&User{}).Where("id = ?", inviteeDiff.Id).Update("register_ip", "198.51.100.40").Error)
	createPendingEpayTopUp(t, inviteeDiff.Id, "aff-diff-1", 10)
	_, err = RechargeEpay("aff-diff-1", "", "198.51.100.40")
	require.NoError(t, err)
	affQuota, affHistory = getUserAffQuota(t, inviterDiff.Id)
	assert.Equal(t, 250000, affQuota)
	assert.Equal(t, 250000, affHistory)
}
