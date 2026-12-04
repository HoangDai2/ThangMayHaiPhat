<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BitrixTask extends Model
{
    use HasFactory;
    protected $guarded = [];
    protected $hidden = ['raw_data'];

    protected $appends = [
        'activity_date',
        'created_date',
        'new_comments_count',
        'creator_data',
        'responsible_data',
        'comments_count',
        'files_count',
        'is_recurrent',
        'customer_data',
        'auditors_data'
    ];

    protected ?array $decodedRawDataCache = null;
    protected mixed $rawDataCacheSource = null;
    protected ?array $resolvedCustomerCache = null;
    protected bool $hasResolvedCustomerCache = false;

    public function decodedRawData(): array
    {
        $source = $this->raw_data ?? null;
        if ($this->decodedRawDataCache !== null && $this->rawDataCacheSource === $source) {
            return $this->decodedRawDataCache;
        }

        $this->rawDataCacheSource = $source;
        if (is_array($source)) {
            return $this->decodedRawDataCache = $source;
        }

        $decoded = json_decode($source ?? '[]', true);
        return $this->decodedRawDataCache = is_array($decoded) ? $decoded : [];
    }

    public function setResolvedCustomer(?BitrixCustomer $customer): void
    {
        $this->hasResolvedCustomerCache = true;
        $this->resolvedCustomerCache = $customer ? [
            'id' => $customer->id,
            'bitrix_id' => $customer->bitrix_id,
            'name' => $customer->name,
            'phone' => $customer->phone,
            'email' => $customer->email,
        ] : null;
    }

    public function extractCrmContactBitrixId(): ?string
    {
        $raw = $this->decodedRawData();
        if (empty($raw['ufCrmTask']) || !is_array($raw['ufCrmTask'])) {
            return null;
        }
        foreach ($raw['ufCrmTask'] as $crmItem) {
            if (is_string($crmItem) && str_starts_with($crmItem, 'C_')) {
                return substr($crmItem, 2);
            }
        }
        return null;
    }

    public function project()
    {
        return $this->belongsTo(BitrixProject::class, 'project_id');
    }

    public function creator()
    {
        return $this->belongsTo(BitrixUser::class, 'created_by', 'bitrix_id');
    }

    public function responsible()
    {
        return $this->belongsTo(BitrixUser::class, 'responsible_id', 'bitrix_id');
    }

    public function comments()
    {
        return $this->hasMany(BitrixTaskComment::class, 'task_id');
    }

    public function files()
    {
        return $this->hasMany(BitrixTaskFile::class, 'task_id');
    }

    public function getActivityDateAttribute()
    {
        $raw = $this->decodedRawData();
        if (!empty($raw['activityDate'])) {
            return $raw['activityDate'];
        }
        if (!empty($raw['changedDate'])) {
            return $raw['changedDate'];
        }
        if (!empty($raw['statusChangedDate'])) {
            return $raw['statusChangedDate'];
        }
        if (!empty($this->attributes['activity_date'])) {
            try {
                return (new \Carbon\Carbon($this->attributes['activity_date'], 'UTC'))->setTimezone('Asia/Ho_Chi_Minh')->toIso8601String();
            } catch (\Exception $e) {
                return $this->attributes['activity_date'];
            }
        }
        return $this->updated_at ? $this->updated_at->setTimezone('Asia/Ho_Chi_Minh')->toIso8601String() : null;
    }

    public function getDeadlineAttribute($value)
    {
        $raw = $this->decodedRawData();
        if (!empty($raw['deadline'])) {
            return $raw['deadline'];
        }
        if ($value) {
            try {
                return (new \Carbon\Carbon($value, 'UTC'))->setTimezone('Asia/Ho_Chi_Minh')->toIso8601String();
            } catch (\Exception $e) {
                return $value;
            }
        }
        return null;
    }

    public function getCreatedDateAttribute()
    {
        $raw = $this->decodedRawData();
        if (!empty($raw['createdDate'])) {
            return $raw['createdDate'];
        }
        if (!empty($raw['dateCreated'])) {
            return $raw['dateCreated'];
        }
        return $this->created_at ? (new \Carbon\Carbon($this->created_at, 'UTC'))->setTimezone('Asia/Ho_Chi_Minh')->toIso8601String() : null;
    }

    public function getNewCommentsCountAttribute()
    {
        if (isset($this->attributes['new_comments_count']) && $this->attributes['new_comments_count'] !== null) {
            return (int) $this->attributes['new_comments_count'];
        }
        $raw = $this->decodedRawData();
        return (int) ($raw['newCommentsCount'] ?? 0);
    }

    public function getCreatorDataAttribute()
    {
        $raw = $this->decodedRawData();
        $name = $raw['creator']['name'] ?? ($this->creator ? $this->creator->name : $this->created_by);
        $icon = $raw['creator']['icon'] ?? ($this->creator ? $this->creator->avatar : '');
        return [
            'id' => $raw['creator']['id'] ?? $this->created_by,
            'name' => $name,
            'icon' => $icon
        ];
    }

    public function getResponsibleDataAttribute()
    {
        $raw = $this->decodedRawData();
        $name = $raw['responsible']['name'] ?? ($this->responsible ? $this->responsible->name : $this->responsible_id);
        $icon = $raw['responsible']['icon'] ?? ($this->responsible ? $this->responsible->avatar : '');
        return [
            'id' => $raw['responsible']['id'] ?? $this->responsible_id,
            'name' => $name,
            'icon' => $icon
        ];
    }

    public function getCommentsCountAttribute()
    {
        $raw = $this->decodedRawData();
        if (isset($raw['commentsCount']) && $raw['commentsCount'] !== null && $raw['commentsCount'] !== '') {
            return (int) $raw['commentsCount'];
        }
        if (array_key_exists('comments_count', $this->attributes) && $this->attributes['comments_count'] > 0) {
            return (int) $this->attributes['comments_count'];
        }
        return $this->relationLoaded('comments') ? $this->comments->count() : $this->comments()->count();
    }

    public function getFilesCountAttribute()
    {
        $raw = $this->decodedRawData();
        if (!empty($raw['ufTaskWebdavFiles']) && is_array($raw['ufTaskWebdavFiles'])) {
            return count($raw['ufTaskWebdavFiles']);
        }
        if (array_key_exists('files_count', $this->attributes) && $this->attributes['files_count'] > 0) {
            return (int) $this->attributes['files_count'];
        }
        return $this->relationLoaded('files') ? $this->files->count() : $this->files()->count();
    }

    public function getIsRecurrentAttribute()
    {
        $raw = $this->decodedRawData();
        return ($raw['replicate'] ?? 'N') === 'Y' || !empty($raw['forkedByTemplateId']);
    }

    public function getCustomerDataAttribute()
    {
        if ($this->project && $this->project->customer) {
            return [
                'id' => $this->project->customer->id,
                'bitrix_id' => $this->project->customer->bitrix_id,
                'name' => $this->project->customer->name,
                'phone' => $this->project->customer->phone,
                'email' => $this->project->customer->email,
            ];
        }

        if ($this->hasResolvedCustomerCache) {
            return $this->resolvedCustomerCache;
        }

        $contactBitrixId = $this->extractCrmContactBitrixId();
        if ($contactBitrixId !== null) {
            $contact = BitrixCustomer::where('bitrix_id', $contactBitrixId)->first();
            $this->setResolvedCustomer($contact);
            return $this->resolvedCustomerCache;
        }

        $this->setResolvedCustomer(null);
        return null;
    }

    public function getAuditorsDataAttribute()
    {
        $raw = $this->decodedRawData();
        if (!empty($raw['auditorsData']) && is_array($raw['auditorsData'])) {
            $list = [];
            foreach ($raw['auditorsData'] as $a) {
                $list[] = [
                    'id' => $a['id'] ?? '',
                    'name' => $a['name'] ?? '',
                    'icon' => $a['icon'] ?? '',
                    'workPosition' => $a['workPosition'] ?? '',
                ];
            }
            return $list;
        }
        return [];
    }
}
