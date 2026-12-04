<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('bitrix_tasks', function (Blueprint $table) {
            if (!Schema::hasColumn('bitrix_tasks', 'details_synced_at')) {
                $table->timestamp('details_synced_at')->nullable()->after('new_comments_count');
            }
            $table->index(['project_id', 'deadline'], 'bitrix_tasks_project_deadline_idx');
            $table->index('activity_date', 'bitrix_tasks_activity_date_idx');
            $table->index('created_by', 'bitrix_tasks_created_by_idx');
            $table->index('responsible_id', 'bitrix_tasks_responsible_id_idx');
        });

        Schema::table('bitrix_projects', function (Blueprint $table) {
            $table->index('name', 'bitrix_projects_name_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('bitrix_tasks', function (Blueprint $table) {
            $table->dropIndex('bitrix_tasks_project_deadline_idx');
            $table->dropIndex('bitrix_tasks_activity_date_idx');
            $table->dropIndex('bitrix_tasks_created_by_idx');
            $table->dropIndex('bitrix_tasks_responsible_id_idx');
            if (Schema::hasColumn('bitrix_tasks', 'details_synced_at')) {
                $table->dropColumn('details_synced_at');
            }
        });

        Schema::table('bitrix_projects', function (Blueprint $table) {
            $table->dropIndex('bitrix_projects_name_idx');
        });
    }
};
