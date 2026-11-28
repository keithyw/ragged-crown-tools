package collection

import (
	"errors"
	"testing"
)

func TestDuplicateErrorField(t *testing.T) {
	cases := map[string]string{
		`E11000 duplicate key error collection: rc.items index: id_unique dup key: { id: "GOLD" }`:       "id",
		`E11000 duplicate key error collection: rc.tile_defs index: code_unique dup key: { code: "gr" }`: "code",
		`write exception: something without a key`:                                                       "",
	}
	for msg, want := range cases {
		got := duplicateError(errors.New(msg))
		if got.Field != want {
			t.Errorf("%q: field %q, want %q", msg, got.Field, want)
		}
		if !errors.Is(got, ErrDuplicate) {
			t.Errorf("%q: not ErrDuplicate", msg)
		}
	}
}
