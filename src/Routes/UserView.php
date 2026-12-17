<?php

namespace Tualo\Office\DSPivotPanel\Routes;

use Tualo\Office\Basic\Route;
use Tualo\Office\Basic\RouteWrapper;
use Tualo\Office\Basic\TualoApplication as App;
use Tualo\Office\DS\Routes\DSBase;
use Tualo\Office\DS\Scopes\DSReadScope;
use Tualo\Office\DSX\Read\AccessControl;

class UserView extends RouteWrapper
{
    private const PRESETS = 'ds_pivot_panel_preset';

    public static function register()
    {
        $scope = DSReadScope::identifier();
        Route::add('/ds-pivot-panel/user-view/(?P<presetId>[A-Za-z0-9_-]{1,64})', function ($matches) use ($scope) {
            header('Cache-Control: no-store');
            App::contenttype('application/json');
            Route::$finished = true;

            try {
                $session = App::get('session');
                $username = $session->getUsername();
                if ($username === false || $username === '') {
                    throw new \DomainException('Eine Anmeldung ist erforderlich.', 401);
                }
                $db = $session->getDB();
                $access = new AccessControl($db);
                DSBase::assertTableScope($scope, self::PRESETS);
                $access->assertRead(self::PRESETS);
                $preset = $db->singleRow(
                    'select dataset from ds_pivot_panel_preset where id = {id}',
                    ['id' => $matches['presetId']]
                );
                if ($preset === false) {
                    throw new \DomainException('Die Pivot-Vorlage wurde nicht gefunden.', 404);
                }
                DSBase::assertTableScope($scope, $preset['dataset']);
                $access->assertRead($preset['dataset']);

                $params = ['id' => $matches['presetId'], 'username' => $username];
                switch ($_SERVER['REQUEST_METHOD']) {
                    case 'GET':
                        $row = $db->singleRow(
                            'select configuration from ds_pivot_panel_user_view where preset_id = {id} and username = {username}',
                            $params
                        );
                        App::result('configuration', $row === false
                            ? null
                            : json_decode($row['configuration'], false, 32, JSON_THROW_ON_ERROR));
                        break;
                    case 'PUT':
                        $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
                        if ($contentType !== 'application/json') {
                            throw new \DomainException('Die Ansicht muss als application/json gesendet werden.', 415);
                        }
                        $configuration = self::validate(file_get_contents('php://input', false, null, 0, 65537));
                        if ($db->execute_with_params(
                            'insert into ds_pivot_panel_user_view (preset_id, username, configuration)
                             values (?, ?, ?)
                             on duplicate key update configuration = values(configuration)',
                            [$params['id'], $username, $configuration]
                        ) !== true) {
                            throw new \RuntimeException('Could not save the private pivot view.');
                        }
                        break;
                    case 'DELETE':
                        if ($db->direct(
                            'delete from ds_pivot_panel_user_view where preset_id = {id} and username = {username}',
                            $params
                        ) !== true) {
                            throw new \RuntimeException('Could not delete the private pivot view.');
                        }
                        break;
                }
                App::result('success', true);
            } catch (\DomainException $e) {
                http_response_code($e->getCode());
                App::result('success', false);
                App::result('msg', $e->getMessage());
            } catch (\Throwable $e) {
                $denied = $e->getCode() === 15403;
                http_response_code($denied ? 403 : 500);
                App::logger('DSPivotPanel')->error('Private Pivot view request failed', ['exception' => $e]);
                App::result('success', false);
                App::result('msg', $denied ? 'Kein Leserecht für Vorlage oder Datenstamm.' : 'Die persönliche Pivot-Ansicht konnte nicht verarbeitet werden.');
            }
        }, ['get', 'put', 'delete'], true, [], $scope);
    }

    private static function validate(string|false $body): string
    {
        if ($body === false) {
            throw new \RuntimeException('Could not read pivot view request body.');
        }
        if (strlen($body) > 65536) {
            throw new \DomainException('Die persönliche Pivot-Ansicht ist zu groß.', 413);
        }
        $config = json_decode($body, false, 32);
        if (!$config instanceof \stdClass || !get_object_vars($config)) {
            throw new \DomainException('Die persönliche Pivot-Ansicht muss ein nicht leeres JSON-Objekt sein.', 400);
        }
        foreach ($config as $key => $items) {
            if (!in_array($key, ['leftAxis', 'topAxis', 'aggregate', 'pivotFilters', 'prefilterValues'], true) ||
                !is_array($items) || ($key === 'aggregate' && !$items)) {
                throw new \DomainException('Die persönliche Pivot-Ansicht enthält ungültige Einstellungen.', 400);
            }
            foreach ($items as $item) {
                if (!$item instanceof \stdClass ||
                    ($key !== 'pivotFilters' && (!is_string($item->dataIndex ?? null) || $item->dataIndex === '')) ||
                    ($key === 'prefilterValues' && (!property_exists($item, 'value') || !self::isPrefilterValue($item->value))) ||
                    ($key === 'aggregate' && (!is_string($item->aggregator ?? null) || $item->aggregator === ''))) {
                    throw new \DomainException('Die persönliche Pivot-Ansicht enthält ungültige Einträge.', 400);
                }
            }
        }
        return $body;
    }

    private static function isPrefilterValue(mixed $value): bool
    {
        if (!is_array($value)) {
            return $value === null || is_scalar($value);
        }
        foreach ($value as $entry) {
            if ($entry !== null && !is_scalar($entry)) {
                return false;
            }
        }
        return true;
    }
}
