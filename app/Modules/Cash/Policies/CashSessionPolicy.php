<?php

namespace App\Modules\Cash\Policies;

use App\Models\User;
use App\Modules\Administration\Policies\BasePolicy;
use App\Modules\Cash\Models\CashSession;

class CashSessionPolicy extends BasePolicy
{
    protected function permissionPrefix(): string
    {
        return 'cash.sessions';
    }

    public function close(User $user, CashSession $session): bool
    {
        if (! $this->belongsToCurrentTenant($session) || ! $session->isOpen()) {
            return false;
        }

        if ($session->opened_by === $user->id) {
            return $this->can($user, 'close');
        }

        return $this->can($user, 'close_any');
    }
}
