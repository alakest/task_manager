<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

$db_file = 'data/database.json';

// Function to get tasks from the database
function get_tasks($db_file) {
    if (!file_exists($db_file)) {
        return [];
    }
    $json_data = file_get_contents($db_file);
    return json_decode($json_data, true);
}

// Function to save tasks to the database
function save_tasks($db_file, $tasks) {
    $json_data = json_encode($tasks, JSON_PRETTY_PRINT);
    file_put_contents($db_file, $json_data);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'OPTIONS') {
    http_response_code(200);
    exit();
}

switch ($method) {
    case 'GET':
        if (isset($_GET['action']) && $_GET['action'] === 'get_icons') {
            $icon_dir = 'assets/icons/';
            $icons = array_values(array_diff(scandir($icon_dir), array('..', '.')));
            echo json_encode($icons);
            exit;
        }
        if (isset($_GET['action']) && $_GET['action'] === 'get_config') {
            $config_file = 'data/config.json';
            if (file_exists($config_file)) {
                echo file_get_contents($config_file);
            } else {
                echo json_encode(['task_types' => []]);
            }
            exit;
        }
        $tasks = get_tasks($db_file);
        echo json_encode($tasks);
        break;

    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true);

        // Check if this is a config update
        if (isset($_GET['action']) && $_GET['action'] === 'update_config') {
            $config_file = 'data/config.json';
            file_put_contents($config_file, json_encode($data, JSON_PRETTY_PRINT));
            echo json_encode(['success' => true, 'message' => 'Config updated.']);
            exit;
        }

        // Check if this is a database replacement
        if (isset($_GET['replace']) && $_GET['replace'] === 'true') {
            if (is_array($data)) {
                save_tasks($db_file, $data);
                echo json_encode(['success' => true, 'message' => 'Database replaced.']);
            } else {
                http_response_code(400);
                echo json_encode(['error' => 'Invalid data format for replacement.']);
            }
        } else {
            $tasks = get_tasks($db_file);

            // Find the highest existing ID to generate a new one
            $new_id = 1;
            if (!empty($tasks)) {
                $ids = array_column($tasks, 'id');
                if (!empty($ids)) { // Ensure there are numeric IDs
                    $new_id = max($ids) + 1;
                }
            }

            $data['id'] = $new_id;
            $tasks[] = $data;
            save_tasks($db_file, $tasks);
            echo json_encode($data);
        }
        break;

    case 'PUT':
        $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
        if ($id === 0) {
            http_response_code(400);
            echo json_encode(['error' => 'Task ID is required.']);
            exit;
        }

        $data = json_decode(file_get_contents('php://input'), true);
        $tasks = get_tasks($db_file);

        $task_index = -1;
        foreach ($tasks as $index => $task) {
            if ($task['id'] === $id) {
                $task_index = $index;
                break;
            }
        }

        if ($task_index === -1) {
            http_response_code(404);
            echo json_encode(['error' => 'Task not found.']);
            exit;
        }

        // Merge updates into the existing task
        $updated_task = array_merge($tasks[$task_index], $data);
        $tasks[$task_index] = $updated_task;

        save_tasks($db_file, $tasks);
        echo json_encode($updated_task);
        break;

    case 'DELETE':
        $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
        if ($id === 0) {
            http_response_code(400);
            echo json_encode(['error' => 'Task ID is required.']);
            exit;
        }

        $tasks = get_tasks($db_file);
        $initial_count = count($tasks);

        $tasks = array_filter($tasks, function($task) use ($id) {
            return $task['id'] !== $id;
        });

        // Re-index the array to prevent it from becoming an object in JSON
        $tasks = array_values($tasks);

        if (count($tasks) === $initial_count) {
            http_response_code(404);
            echo json_encode(['error' => 'Task not found.']);
            exit;
        }

        save_tasks($db_file, $tasks);
        echo json_encode(['success' => true, 'message' => 'Task deleted.']);
        break;

    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        break;
}
?>
