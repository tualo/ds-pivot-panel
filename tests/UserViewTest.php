<?php

namespace Tualo\Office\Basic {
    class RouteWrapper {}
    class Route
    {
        public static bool $finished;
        public static \Closure $handler;

        public static function add($path, $handler, $methods, $authenticated, $inputs, $scope): void
        {
            if (!$authenticated || $scope !== 'ds.read' || $methods !== ['get', 'put', 'delete']) {
                throw new \RuntimeException('Personal views must require an authenticated DS read scope.');
            }
            self::$handler = $handler;
        }
    }

    class TualoApplication
    {
        public static object $session;
        public static array $result = [];
        public static function get($key): object { return self::$session; }
        public static function contenttype($type): void {}
        public static function result($key, $value): void { self::$result[$key] = $value; }
        public static function logger($name): object
        {
            return new class {
                public function error($message, $context): void {}
            };
        }
    }
}

namespace Tualo\Office\DS\Scopes {
    class DSReadScope { public static function identifier(): string { return 'ds.read'; } }
}

namespace Tualo\Office\DS\Routes {
    class DSBase { public static function assertTableScope($scope, $table): void {} }
}

namespace Tualo\Office\DSPivotPanel\Routes {
    function file_get_contents($path, ...$options): string { return $GLOBALS['testBody']; }
}

namespace {
    use Tualo\Office\Basic\Route;
    use Tualo\Office\Basic\TualoApplication as App;
    use Tualo\Office\DSPivotPanel\Routes\UserView;

    require dirname(__DIR__, 2) . '/dsx/src/Read/AccessControl.php';
    require dirname(__DIR__) . '/src/Routes/UserView.php';

    function check(bool $condition, string $message): void
    {
        if (!$condition) throw new \RuntimeException($message);
    }

    $db = new class {
        public array $views = [];
        public array $readable = ['ds_pivot_panel_preset', 'sales'];

        public function singleRow($sql, $params): array|false
        {
            if (!isset($params['username'])) return ['dataset' => 'sales'];
            check(str_contains($sql, 'where preset_id = {id} and username = {username}'), 'Unscoped read');
            $value = $this->views[$params['id']][$params['username']] ?? null;
            return $value === null ? false : ['configuration' => $value];
        }

        public function direct($sql, $params): array|bool
        {
            if (str_starts_with($sql, 'delete ')) {
                check(str_contains($sql, 'where preset_id = {id} and username = {username}'), 'Unscoped delete');
                unset($this->views[$params['id']][$params['username']]);
                return true;
            }
            return in_array($params['tablename'], $this->readable, true) ? [['table_name' => $params['tablename']]] : [];
        }

        public function execute_with_params($sql, array $params): bool
        {
            [$id, $username, $config] = $params;
            $this->views[$id][$username] = $config;
            return true;
        }
    };
    App::$session = new class($db) {
        public string $username = 'alice';
        public function __construct(private object $db) {}
        public function getUsername(): string { return $this->username; }
        public function getDB(): object { return $this->db; }
    };
    UserView::register();

    function callView(string $method, string $body = ''): array
    {
        $GLOBALS['testBody'] = $body;
        $_SERVER['REQUEST_METHOD'] = $method;
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $_REQUEST['username'] = 'alice';
        http_response_code(200);
        App::$result = [];
        (Route::$handler)(['presetId' => 'sales-de']);
        return App::$result;
    }

    check(callView('PUT', '{"leftAxis":[{"dataIndex":"company"}]}')['success'], 'PUT failed');
    check(callView('PUT', '{"leftAxis":[],"pivotFilters":[]}')['success'], 'Replacement failed');
    check((array)callView('GET')['configuration'] === ['leftAxis' => [], 'pivotFilters' => []], 'Replacement was not returned');
    $prefilters = '{"prefilterValues":[{"dataIndex":"booked_on","value":[null,null]},{"dataIndex":"company","value":""},{"dataIndex":"units","value":0}]}';
    check(callView('PUT', $prefilters)['success'], 'Personal prefilters were not saved');
    check(json_encode(callView('GET')['configuration']) === $prefilters, 'Personal prefilters did not round trip');
    check(!callView('PUT', '{"prefilterValues":[{"dataIndex":"company","value":{"operator":"eq"}}]}')['success']
        && http_response_code() === 400, 'Object values must not be accepted as prefilters');
    check(!callView('PUT', '{"maxRows":5000}')['success'] && http_response_code() === 400, 'Central row limit could be overridden');

    App::$session->username = 'bob';
    check(callView('GET')['configuration'] === null, 'Personal view leaked to another user');
    check(callView('DELETE')['success'], 'Deleting a missing personal view must work');
    App::$session->username = 'alice';
    check(callView('GET')['configuration'] !== null, 'Another user deleted the personal view');

    $db->readable = ['ds_pivot_panel_preset'];
    check(!callView('GET')['success'] && http_response_code() === 403, 'Source access was not checked');
    $db->readable[] = 'sales';
    check(callView('DELETE')['success'] && callView('GET')['configuration'] === null, 'Reset did not remove the personal view');
    echo "Private pivot view API tests passed\n";
}
